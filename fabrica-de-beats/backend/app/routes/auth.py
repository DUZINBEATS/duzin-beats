"""Rotas de autenticação. Finas por design: validam a entrada, chamam o serviço e montam a resposta."""
from __future__ import annotations

import logging

from flask import Blueprint, g, jsonify, request

from app.error_handlers import envelope
from app.errors import AuthenticationError, NotFoundError
from app.schemas.auth import CHANGE_PASSWORD, EMAIL_ONLY, LOGIN, REGISTER, RESET_PASSWORD, TOKEN_ONLY
from app.schemas.users import serialize_me, serialize_session
from app.security.csrf import csrf_protect
from app.security.limits import rate_limited
from app.security.permissions import require_auth
from app.security.validators import parse_uuid_v4
from app.services.container import get_services
from app.utils.http import clear_auth_cookies, json_body, request_context, set_csrf_cookie, set_refresh_cookie

logger = logging.getLogger(__name__)
auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")


def _generic(message: str, status: int = 202):  # noqa: ANN202
    return jsonify(message=message), status


def _session_response(result):  # noqa: ANN001, ANN202
    services = get_services()
    response = jsonify(
        access_token=result.access_token,
        token_type="Bearer",
        expires_in=result.expires_in,
        user=serialize_me(result.user),
    )
    set_refresh_cookie(response, services.settings, result.refresh_token, result.refresh_max_age_s)
    set_csrf_cookie(response, services.settings, services.csrf.new_token())  # token novo a cada emissão
    return response


@auth_bp.get("/csrf")
def csrf_token():
    """Emite o par cookie + token usado nas rotas autenticadas por cookie (refresh/logout)."""
    services = get_services()
    token = services.csrf.new_token()
    response = jsonify(csrf_token=token)
    set_csrf_cookie(response, services.settings, token)
    return response


@auth_bp.post("/register")
@rate_limited("register")
def register():
    data = json_body(REGISTER)
    if data["website"]:  # honeypot preenchido: robô. Responde igual, não cria nada.
        logger.info("honeypot_triggered", extra={"ip": request.remote_addr})
    else:
        get_services().auth.register(
            username=data["username"],
            email=data["email"],
            password=data["password"],
            display_name=data["display_name"] or None,
            ctx=request_context(),
        )
    return _generic("Se os dados forem válidos, enviaremos um e-mail para você confirmar a conta.")


@auth_bp.post("/verify-email")
def verify_email():
    data = json_body(TOKEN_ONLY)
    get_services().auth.verify_email(data["token"], request_context())
    return _generic("E-mail confirmado. Agora você já pode entrar.", 200)


@auth_bp.post("/resend-verification")
@rate_limited("verify_resend")
def resend_verification():
    data = json_body(EMAIL_ONLY)
    get_services().auth.resend_verification(data["email"], request_context())
    return _generic("Se existir uma conta pendente com este e-mail, enviaremos um novo link.")


@auth_bp.post("/login")
def login():
    data = json_body(LOGIN)
    result = get_services().auth.login(email=data["email"], password=data["password"], ctx=request_context())
    return _session_response(result)


@auth_bp.post("/refresh")
@csrf_protect
def refresh():
    services = get_services()
    try:
        result = services.auth.refresh(request.cookies.get(services.settings.refresh_cookie_name), request_context())
    except AuthenticationError as exc:
        response = envelope(exc.status_code, exc.code, exc.message, exc.details, exc.headers)
        clear_auth_cookies(response, services.settings)  # cookie inválido não deve continuar sendo enviado
        return response
    return _session_response(result)


@auth_bp.post("/logout")
@csrf_protect
def logout():
    services = get_services()
    services.auth.logout(request.cookies.get(services.settings.refresh_cookie_name), request_context())
    response = jsonify(message="Sessão encerrada.")
    clear_auth_cookies(response, services.settings)
    return response


@auth_bp.post("/logout-all")
@require_auth
def logout_all():
    services = get_services()
    services.auth.logout_all(g.principal, request_context())
    response = jsonify(message="Todas as sessões foram encerradas.")
    clear_auth_cookies(response, services.settings)
    return response


@auth_bp.get("/sessions")
@require_auth
def list_sessions():
    sessions = get_services().auth.list_sessions(g.principal)
    return jsonify(sessions=[serialize_session(s, g.principal.session_id) for s in sessions])


@auth_bp.delete("/sessions/<session_id>")
@require_auth
def revoke_session(session_id: str):
    parsed = parse_uuid_v4(session_id)
    if parsed is None:
        raise NotFoundError()
    services = get_services()
    services.auth.revoke_session(g.principal, parsed, request_context())
    response = jsonify(message="Sessão encerrada.")
    if str(parsed) == g.principal.session_id:
        clear_auth_cookies(response, services.settings)
    return response


@auth_bp.post("/password/forgot")
@rate_limited("recovery")
def forgot_password():
    data = json_body(EMAIL_ONLY)
    get_services().auth.request_password_reset(data["email"], request_context())
    return _generic("Se o e-mail estiver cadastrado, enviaremos as instruções para redefinir a senha.")


@auth_bp.post("/password/reset")
@rate_limited("password_reset")
def reset_password():
    data = json_body(RESET_PASSWORD)
    get_services().auth.reset_password(data["token"], data["new_password"], request_context())
    return _generic("Senha redefinida. Entre com a nova senha.", 200)


@auth_bp.post("/password/change")
@require_auth
@rate_limited("password_change", by="user")
def change_password():
    data = json_body(CHANGE_PASSWORD)
    get_services().auth.change_password(g.principal, data["current_password"], data["new_password"], request_context())
    return _generic("Senha alterada. As outras sessões foram encerradas.", 200)
