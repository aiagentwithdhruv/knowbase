"""Auth routes: login, signup, refresh, profile."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user
from app.schemas.auth import (
    AuthTokens,
    LoginRequest,
    ProfileUpdateRequest,
    RefreshRequest,
    SignupRequest,
    UserResponse,
)
from app.schemas.common import DataResponse
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/signup", response_model=DataResponse[AuthTokens], status_code=201)
async def signup(body: SignupRequest):
    result = await auth_service.signup(
        email=body.email,
        password=body.password,
        display_name=body.display_name,
        organization_name=body.organization_name,
        organization_id=body.organization_id,
    )
    return DataResponse(data=AuthTokens(**result))


@router.post("/login", response_model=DataResponse[AuthTokens])
async def login(body: LoginRequest):
    result = await auth_service.login(email=body.email, password=body.password)
    return DataResponse(data=AuthTokens(**result))


@router.post("/refresh", response_model=DataResponse[AuthTokens])
async def refresh(body: RefreshRequest):
    result = await auth_service.refresh_token(body.refresh_token)
    return DataResponse(data=AuthTokens(**result))


@router.get("/me", response_model=DataResponse[UserResponse])
async def get_me(user: CurrentUser = Depends(get_current_user)):
    profile = await auth_service.get_profile(user.id, user.organization_id)
    return DataResponse(data=UserResponse(**profile))


@router.patch("/me", response_model=DataResponse[UserResponse])
async def update_me(
    body: ProfileUpdateRequest,
    user: CurrentUser = Depends(get_current_user),
):
    profile = await auth_service.update_profile(
        user.id, user.organization_id, body.model_dump(exclude_none=True)
    )
    return DataResponse(data=UserResponse(**profile))
