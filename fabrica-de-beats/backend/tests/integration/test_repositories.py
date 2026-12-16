"""Comportamentos que só o banco de verdade mostra: unicidade, fusos horários, revogação em massa, retenção."""
from __future__ import annotations

import tempfile
import unittest
from datetime import datetime, timedelta, timezone

from tests.integration.support import HAS_STACK, SKIP_REASON, make_real_app


@unittest.skipUnless(HAS_STACK, SKIP_REASON)
class RepositoryTests(unittest.TestCase):
    def setUp(self):
        from app.extensions.database import db

        self.tmp = tempfile.TemporaryDirectory()
        self.app = make_real_app(self.tmp.name)
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.drop_all()
        db.create_all()

    def tearDown(self):
        from app.extensions.database import db

        db.session.remove()
        db.drop_all()
        self.ctx.pop()
        self.tmp.cleanup()

    def make_user(self, username="ana", email="ana@exemplo.com"):
        from app.extensions.database import db
        from app.repositories.users import UserRepository
        from app.utils.time import utcnow

        user = UserRepository().create(username=username, email=email, password_hash="hash", display_name=username, terms_version="1", now=utcnow())
        db.session.commit()
        return user

    def test_unique_constraints_become_duplicate_errors_with_the_right_field(self):
        from app.repositories.errors import DuplicateError
        from app.repositories.users import UserRepository
        from app.utils.time import utcnow

        self.make_user()
        with self.assertRaises(DuplicateError) as dup_username:
            UserRepository().create(username="ana", email="outro@exemplo.com", password_hash="h", display_name="x", terms_version="1", now=utcnow())
        self.assertEqual(dup_username.exception.field, "username")
        with self.assertRaises(DuplicateError) as dup_email:
            UserRepository().create(username="bia", email="ana@exemplo.com", password_hash="h", display_name="x", terms_version="1", now=utcnow())
        self.assertEqual(dup_email.exception.field, "email")

    def test_datetimes_roundtrip_as_utc_aware_and_naive_is_refused(self):
        from sqlalchemy.exc import StatementError

        from app.extensions.database import db
        from app.models.user import User

        user = self.make_user()
        db.session.expire_all()
        loaded = db.session.get(User, user.id)
        self.assertIsNotNone(loaded.created_at.tzinfo)
        self.assertEqual(loaded.created_at.utcoffset(), timedelta(0))
        loaded.email_verified_at = datetime.now()  # ingênuo
        with self.assertRaises((StatementError, ValueError)):
            db.session.commit()
        db.session.rollback()

    def test_revoke_all_except_current_and_purge(self):
        from app.extensions.database import db
        from app.repositories.sessions import SessionRepository
        from app.utils.time import utcnow

        user, repo, now = self.make_user(), SessionRepository(), utcnow()
        sessions = [repo.create(user_id=user.id, user_agent="ua", ip_masked="1.2.3.0/24", now=now, absolute_expires_at=now + timedelta(days=30)) for _ in range(3)]
        db.session.commit()
        changed = repo.revoke_all(user.id, "teste", now, except_session_id=sessions[0].id)
        db.session.commit()
        db.session.expire_all()
        self.assertEqual(changed, 2)
        self.assertIsNone(repo.get(sessions[0].id).revoked_at)
        self.assertEqual(len(repo.list_active(user.id, now)), 1)
        removed = repo.purge(now + timedelta(days=1))
        db.session.commit()
        self.assertEqual(removed, 2)  # só as revogadas (a ativa não expirou)

    def test_refresh_token_lookup_by_hash_and_unique_hash(self):
        from sqlalchemy.exc import IntegrityError

        from app.extensions.database import db
        from app.repositories.sessions import SessionRepository
        from app.utils.time import utcnow

        user, repo, now = self.make_user(), SessionRepository(), utcnow()
        session = repo.create(user_id=user.id, user_agent="ua", ip_masked="", now=now, absolute_expires_at=now + timedelta(days=30))
        repo.add_refresh_token(session_id=session.id, token_hash="a" * 64, expires_at=now + timedelta(days=7), now=now)
        db.session.commit()
        self.assertIsNotNone(repo.find_refresh_token("a" * 64, for_update=True))
        self.assertIsNone(repo.find_refresh_token("b" * 64))
        with self.assertRaises(IntegrityError):
            repo.add_refresh_token(session_id=session.id, token_hash="a" * 64, expires_at=now, now=now)
        db.session.rollback()

    def test_audit_purge_respects_retention(self):
        from app.extensions.database import db
        from app.models.audit import AuditLog
        from app.repositories.audit import AuditRepository
        from app.utils.time import utcnow

        now = utcnow()
        db.session.add_all([AuditLog(event="velho", outcome="success", created_at=now - timedelta(days=400)), AuditLog(event="novo", outcome="success", created_at=now)])
        db.session.commit()
        self.assertEqual(AuditRepository().purge(now - timedelta(days=180)), 1)
        db.session.commit()
        self.assertEqual([r.event for r in db.session.query(AuditLog).all()], ["novo"])


if __name__ == "__main__":
    unittest.main()
