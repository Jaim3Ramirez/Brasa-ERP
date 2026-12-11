from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...auth import get_current_user
from ...database import get_db
from ...models import Product, StockMovement
from ...schemas import ProductCreate, ProductOut, ProductUpdate, StockAdjustment, StockMovementOut

router = APIRouter()
MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024


def detect_product_image_type(content: bytes) -> str | None:
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if content.startswith(b"RIFF") and content[8:12] == b"WEBP":
        return "image/webp"
    return None

def find_product(
    db: Session,
    product_id: int,
    owner_id: UUID,
    *,
    lock: bool = False,
) -> Product:
    statement = select(Product).where(
        Product.id == product_id,
        Product.owner_id == owner_id,
        Product.is_active.is_(True),
    )
    if lock:
        statement = statement.with_for_update()
    product = db.scalar(statement)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Producto no encontrado.")
    return product

@router.get("/api/products", response_model=list[ProductOut])
def list_products(
    q: str | None = Query(default=None, max_length=120),
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    owner_id: UUID = Depends(get_current_user),
) -> list[Product]:
    statement = select(Product).where(Product.owner_id == owner_id)
    if not include_inactive:
        statement = statement.where(Product.is_active.is_(True))
    if q is not None and q.strip():
        search = f"%{q.strip()}%"
        statement = statement.where(
            Product.name.ilike(search) | Product.category.ilike(search)
        )
    return list(db.scalars(statement.order_by(func.lower(Product.name))).all())

@router.put("/api/products/{product_id}/image", response_model=ProductOut)
async def upload_product_image(
    product_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    owner_id: UUID = Depends(get_current_user),
) -> Product:
    product = find_product(db, product_id, owner_id)
    content = await file.read(MAX_PRODUCT_IMAGE_BYTES + 1)
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo de imagen está vacío.",
        )
    if len(content) > MAX_PRODUCT_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="La imagen no puede superar los 5 MB.",
        )
    content_type = detect_product_image_type(content)
    if content_type is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Usa una imagen JPG, PNG o WebP válida.",
        )

    product.image_data = content
    product.image_content_type = content_type
    db.commit()
    db.refresh(product)
    return product

@router.get("/api/products/{product_id}/image")
def get_product_image(
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: UUID = Depends(get_current_user),
) -> Response:
    product = find_product(db, product_id, owner_id)
    if product.image_data is None or product.image_content_type is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El producto no tiene una imagen cargada.",
        )
    return Response(
        content=product.image_data,
        media_type=product.image_content_type,
        headers={
            "Cache-Control": "private, max-age=300",
            "X-Content-Type-Options": "nosniff",
        },
    )

@router.post(
    "/api/products",
    response_model=ProductOut,
    status_code=status.HTTP_201_CREATED,
)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    owner_id: UUID = Depends(get_current_user),
) -> Product:
    values = payload.model_dump()
    product = Product(owner_id=owner_id, **values)
    db.add(product)
    db.flush()
    if product.stock > 0:
        db.add(
            StockMovement(
                owner_id=owner_id,
                product_id=product.id,
                quantity_delta=product.stock,
                note="Existencia inicial",
            )
        )
    db.commit()
    db.refresh(product)
    return product

@router.patch("/api/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    owner_id: UUID = Depends(get_current_user),
) -> Product:
    product = find_product(db, product_id, owner_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(product, field, value)
    db.commit()
    db.refresh(product)
    return product

@router.delete("/api/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_product(
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: UUID = Depends(get_current_user),
) -> Response:
    product = find_product(db, product_id, owner_id)
    product.is_active = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.post("/api/products/{product_id}/stock-movements", response_model=ProductOut)
def adjust_product_stock(
    product_id: int,
    payload: StockAdjustment,
    db: Session = Depends(get_db),
    owner_id: UUID = Depends(get_current_user),
) -> Product:
    product = find_product(db, product_id, owner_id, lock=True)
    updated_stock = product.stock + payload.quantity_delta
    if updated_stock < 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El ajuste no puede dejar la existencia por debajo de cero.",
        )

    product.stock = updated_stock
    db.add(
        StockMovement(
            owner_id=owner_id,
            product_id=product.id,
            quantity_delta=payload.quantity_delta,
            note=payload.note,
        )
    )
    db.commit()
    db.refresh(product)
    return product

@router.get(
    "/api/products/{product_id}/stock-movements",
    response_model=list[StockMovementOut],
)
def list_product_stock_movements(
    product_id: int,
    db: Session = Depends(get_db),
    owner_id: UUID = Depends(get_current_user),
) -> list[StockMovement]:
    find_product(db, product_id, owner_id)
    statement = (
        select(StockMovement)
        .where(
            StockMovement.product_id == product_id,
            StockMovement.owner_id == owner_id,
        )
        .order_by(StockMovement.created_at.desc(), StockMovement.id.desc())
    )
    return list(db.scalars(statement).all())
