from __future__ import annotations

from app.schemas.base import Field
from app.security.validators import clean_text, normalize_email, validate_username

PASSWORD_INPUT = Field(min_len=1, max_len=128, strip=False)  # a política de força é aplicada no serviço
TOKEN_INPUT = Field(min_len=16, max_len=128)

REGISTER = {
    "username": Field(min_len=3, max_len=30, check=validate_username),
    "email": Field(min_len=3, max_len=254, check=normalize_email),
    "password": PASSWORD_INPUT,
    "display_name": Field(required=False, min_len=0, max_len=50, check=lambda v: clean_text(v, max_len=50)),
    "accept_terms": Field(kind="bool", must_be_true=True),
    "website": Field(required=False, min_len=0, max_len=200, default=""),  # isca (honeypot): humanos não veem
}

LOGIN = {"email": Field(max_len=254), "password": PASSWORD_INPUT}
EMAIL_ONLY = {"email": Field(max_len=254)}
TOKEN_ONLY = {"token": TOKEN_INPUT}
RESET_PASSWORD = {"token": TOKEN_INPUT, "new_password": PASSWORD_INPUT}
CHANGE_PASSWORD = {"current_password": PASSWORD_INPUT, "new_password": PASSWORD_INPUT}
