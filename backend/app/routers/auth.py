"""Authentication endpoints (FR1)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from ..auth import authenticate_user, create_access_token, get_current_user
from ..database import get_db
from ..models import AuditLog, User
from ..schemas import LoginRequest, Token, UserOut

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/token", response_model=Token)
def login_for_token(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)) -> Token:
    """OAuth2 password flow (username field carries the email)."""
    user = authenticate_user(db, form.username, form.password)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    _audit(db, user, "login")
    return Token(access_token=create_access_token(user.email, user.role.value))


@router.post("/login", response_model=Token)
def login_json(body: LoginRequest, db: Session = Depends(get_db)) -> Token:
    user = authenticate_user(db, body.email, body.password)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    _audit(db, user, "login")
    return Token(access_token=create_access_token(user.email, user.role.value))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user


def _audit(db: Session, user: User, action: str) -> None:
    db.add(AuditLog(user_id=user.id, actor=user.email, action=action, detail=f"role={user.role.value}"))
    db.commit()
