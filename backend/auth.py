"""
auth.py — /auth router: company signup, login, JWT utilities.
"""

import os
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext

from database import get_db
from schemas import CompanyOut, LoginRequest, SignupRequest, TokenResponse, UpdateProfileRequest

SECRET_KEY = os.getenv("SECRET_KEY", "erp-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
# auto_error=False so missing tokens don't auto-reject (needed for DEV_MODE)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)

# Hardcoded identity returned in DEV_MODE when no token is provided.
# id=9999 avoids collisions with real signups (AUTOINCREMENT starts at 1).
_DEV_COMPANY = {
    "id": 9999,
    "name": "Dev Company",
    "email": "dev@localhost",
    "created_at": "2026-01-01 00:00:00",
}

router = APIRouter()


def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(company_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": str(company_id), "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_company(
    token: str | None = Depends(oauth2_scheme),
    db=Depends(get_db),
) -> dict:
    dev_mode = os.getenv("DEV_MODE", "false").lower() == "true"
    if dev_mode and not token:
        return _DEV_COMPANY

    credentials_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if token is None:
        raise credentials_exc
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        company_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise credentials_exc

    async with db.execute("SELECT * FROM companies WHERE id = ?", (company_id,)) as cur:
        row = await cur.fetchone()
    if row is None:
        raise credentials_exc
    return dict(row)


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def signup(body: SignupRequest, db=Depends(get_db)):
    async with db.execute(
        "SELECT id FROM companies WHERE email = ?", (body.email,)
    ) as cur:
        if await cur.fetchone():
            raise HTTPException(status_code=400, detail="Email already registered")

    async with db.execute(
        "SELECT id FROM companies WHERE name = ?", (body.name,)
    ) as cur:
        if await cur.fetchone():
            raise HTTPException(status_code=400, detail="Company name already taken")

    hashed = hash_password(body.password)
    async with db.execute(
        "INSERT INTO companies (name, email, password_hash) VALUES (?, ?, ?)",
        (body.name, body.email, hashed),
    ) as cur:
        company_id = cur.lastrowid
    await db.commit()

    return TokenResponse(access_token=create_access_token(company_id))


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, db=Depends(get_db)):
    async with db.execute(
        "SELECT * FROM companies WHERE email = ?", (body.email,)
    ) as cur:
        row = await cur.fetchone()

    if row is None or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return TokenResponse(access_token=create_access_token(row["id"]))


@router.get("/me", response_model=CompanyOut)
async def me(company: dict = Depends(get_current_company)):
    return CompanyOut(**{k: company[k] for k in ["id", "name", "email", "created_at"]})


@router.patch("/me", response_model=CompanyOut)
async def update_me(
    body: UpdateProfileRequest,
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    updates: list[str] = []
    params: list = []

    if body.name is not None:
        async with db.execute(
            "SELECT id FROM companies WHERE name = ? AND id != ?", (body.name, company["id"])
        ) as cur:
            if await cur.fetchone():
                raise HTTPException(status_code=400, detail="Company name already taken")
        updates.append("name = ?")
        params.append(body.name)

    if body.email is not None:
        async with db.execute(
            "SELECT id FROM companies WHERE email = ? AND id != ?", (body.email, company["id"])
        ) as cur:
            if await cur.fetchone():
                raise HTTPException(status_code=400, detail="Email already in use")
        updates.append("email = ?")
        params.append(body.email)

    if body.new_password is not None:
        if not body.current_password:
            raise HTTPException(status_code=400, detail="Current password is required to set a new password")
        if not verify_password(body.current_password, company["password_hash"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect")
        updates.append("password_hash = ?")
        params.append(hash_password(body.new_password))

    if updates:
        params.append(company["id"])
        await db.execute(
            f"UPDATE companies SET {', '.join(updates)} WHERE id = ?", params
        )
        await db.commit()

    async with db.execute("SELECT * FROM companies WHERE id = ?", (company["id"],)) as cur:
        row = await cur.fetchone()
    row = dict(row)
    return CompanyOut(**{k: row[k] for k in ["id", "name", "email", "created_at"]})
