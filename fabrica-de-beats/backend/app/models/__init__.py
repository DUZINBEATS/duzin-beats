"""Importe todos os modelos aqui para o Alembic enxergá-los."""
from app.models.audit import AuditLog
from app.models.assistant import AssistantAction, AssistantConversation, AssistantMessage
from app.models.reference import ReferenceAsset
from app.models.billing import Payment, Plan, Subscription, UsageCounter, UsageEvent, WebhookEvent
from app.models.auth import AuthSession, EmailToken, RefreshToken
from app.models.studio import BeatBox, BeatBoxVersion, DrumKit, Favorite, GenerationJob, Project, RenderArtifact, SampleAsset
from app.models.user import User

__all__ = ["AuditLog", "AssistantAction", "AssistantConversation", "AssistantMessage", "ReferenceAsset", "Payment", "Plan", "Subscription", "UsageCounter", "UsageEvent", "WebhookEvent", "AuthSession", "BeatBox", "BeatBoxVersion", "DrumKit", "EmailToken", "Favorite", "GenerationJob", "Project", "RefreshToken", "RenderArtifact", "SampleAsset", "User"]
