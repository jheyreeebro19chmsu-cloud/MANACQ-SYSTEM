"""End-to-end FastAPI test suite for GRPMIS backend (runs against an isolated temp SQLite DB)."""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

# Point SQLite to an isolated temp file and disable Supabase for deterministic local testing
_tmp_dir = tempfile.mkdtemp(prefix="grpmis_test_")
os.environ["GRPMIS_DB_PATH"] = str(Path(_tmp_dir) / "test_grpmis.db")
os.environ["SUPABASE_URL"] = ""
os.environ["SUPABASE_KEY"] = ""
os.environ["GRPMIS_SECRET_KEY"] = "test-secret-key-for-ci"

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402


def run_tests() -> None:
    with TestClient(app) as client:
        # 1. Health check
        res = client.get("/api/health")
        assert res.status_code == 200, res.text
        assert res.json()["status"] == "ok"
        assert res.json()["database"] == "sqlite"

        # 2. Unauthorized dashboard rejection
        res = client.get("/api/dashboard")
        assert res.status_code == 401

        # 3. Only Graduate Student & Faculty Adviser accounts remain (3 seeded users); other roles are rejected
        seeded_role_accounts = [
            ("jhey.ebro@chmsu.edu.ph", "Chmsu@2026", "Graduate Student"),
            ("mc.villanueva@chmsu.edu.ph", "Chmsu@2026", "Graduate Student"),
            ("roberto.reyes@chmsu.edu.ph", "Adviser@2026", "Faculty Adviser"),
        ]
        for acct_email, acct_pw, expected_role in seeded_role_accounts:
            assert client.post(
                "/api/auth/login",
                json={"email": acct_email, "password": "WrongPassword"},
            ).status_code == 401
            ok_acct = client.post(
                "/api/auth/login",
                json={"email": acct_email, "password": acct_pw},
            )
            assert ok_acct.status_code == 200, ok_acct.text
            assert ok_acct.json()["user"]["role"] == expected_role

        # Verify removed admin/coordinator accounts cannot log in
        for removed_email, removed_pw in [
            ("admin@chmsu.edu.ph", "Admin@2026"),
            ("andrea.lim@chmsu.edu.ph", "Coord@2026"),
            ("elena.soriano@chmsu.edu.ph", "Research@2026"),
        ]:
            assert client.post(
                "/api/auth/login",
                json={"email": removed_email, "password": removed_pw},
            ).status_code == 401

        # Unregistered email cannot bypass login
        assert client.post(
            "/api/auth/login",
            json={"email": "unknown.user@chmsu.edu.ph", "password": "AnyPassword123"},
        ).status_code == 401

        # 4. Sign up creates a new account, blocks duplicates, and enforces password
        email = "researcher.test@chmsu.edu.ph"
        signup_res = client.post(
            "/api/auth/signup",
            json={
                "full_name": "Test Graduate Researcher",
                "email": email,
                "password": "SecurePassword123!",
                "role": "Faculty Adviser",
                "program": "College of Education",
            },
        )
        assert signup_res.status_code == 201, signup_res.text
        assert signup_res.json()["user"]["role"] == "Faculty Adviser"
        token = signup_res.json()["token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Duplicate signup rejected with 409
        dup_signup = client.post(
            "/api/auth/signup",
            json={
                "full_name": "Duplicate",
                "email": email,
                "password": "AnotherPassword123!",
            },
        )
        assert dup_signup.status_code == 409

        # Wrong password rejected with 401
        bad_login = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword"})
        assert bad_login.status_code == 401, "Expected 401 for wrong password"

        # 5. Correct password succeeds
        ok_login = client.post("/api/auth/login", json={"email": email, "password": "SecurePassword123!"})
        assert ok_login.status_code == 200

        # 6. Newly signed-up account starts clean at 0% / 0 results (only institutional resources seeded)
        dash = client.get("/api/dashboard", headers=headers).json()
        assert dash["research_progress"] == 0
        assert dash["readiness_score"] == 0
        assert len(dash["research_topics"]) == 0
        assert len(dash["publications"]) == 0
        assert len(dash["milestones"]) == 0
        assert len(dash["feedback"]) == 0
        assert len(dash["reports"]) == 0
        assert len(dash["resources"]) >= 6

        # 7. Research Topic CRUD + 404 check
        created = client.post(
            "/api/topics",
            headers=headers,
            json={
                "title": "Test Adaptive STEM Study",
                "category": "Thesis",
                "adviser": "Dr. Roberto Reyes",
                "ethics_code": "CHMSU-REC-2026-999",
                "abstract": "Testing topic creation.",
                "phase": "Proposal",
                "progress": 25,
            },
        )
        assert created.status_code == 200, created.text
        topic_id = created.json()["research_topics"][0]["id"]

        updated = client.patch(
            f"/api/topics/{topic_id}",
            headers=headers,
            json={"phase": "Data Collection", "progress": 60},
        )
        assert updated.status_code == 200
        assert updated.json()["research_topics"][0]["progress"] == 60

        deleted = client.delete(f"/api/topics/{topic_id}", headers=headers)
        assert deleted.status_code == 200
        assert client.delete("/api/topics/999999", headers=headers).status_code == 404

        # 8. Publications CRUD & readiness recalculation
        pub_res = client.post(
            "/api/publications",
            headers=headers,
            json={
                "title": "Test Manuscript",
                "journal": "Test Journal",
                "authors": "Test Author",
                "manuscript_type": "Journal Article",
                "status": "Drafting",
                "target_date": "2026-12-30",
                "doi": "",
                "checks": [True, True, False, False, False],
            },
        )
        assert pub_res.status_code == 200
        pub_id = pub_res.json()["publications"][0]["id"]
        assert client.patch(f"/api/publications/{pub_id}", headers=headers, json={"status": "Submitted"}).status_code == 200
        assert client.delete(f"/api/publications/{pub_id}", headers=headers).status_code == 200
        assert client.delete("/api/publications/999999", headers=headers).status_code == 404

        # 9. Milestones create, toggle, delete, 404
        ms_res = client.post(
            "/api/milestones",
            headers=headers,
            json={"date": "29", "month": "DEC", "title": "Final Defense", "meta": "Room 101", "status": "Priority"},
        )
        assert ms_res.status_code == 200
        ms_id = ms_res.json()["milestones"][-1]["id"]
        assert client.patch(f"/api/milestones/{ms_id}", headers=headers, json={"title": "Updated Final Defense"}).status_code == 200
        assert client.post(f"/api/milestones/{ms_id}/toggle", headers=headers).status_code == 200
        assert client.delete(f"/api/milestones/{ms_id}", headers=headers).status_code == 200
        assert client.post("/api/milestones/999999/toggle", headers=headers).status_code == 404

        # 10. Feedback create, reply, delete
        fb_res = client.post(
            "/api/feedback",
            headers=headers,
            json={"adviser_name": "Dr. Andrea Lim", "comment": "Check Table 2", "section": "Chapter 4"},
        )
        assert fb_res.status_code == 200
        fb_id = fb_res.json()["feedback"][0]["id"]
        rep_res = client.post(f"/api/feedback/{fb_id}/reply", headers=headers, json={"reply": "Updated Table 2."})
        assert rep_res.status_code == 200
        assert rep_res.json()["feedback"][0]["acknowledged"] is True
        assert client.delete(f"/api/feedback/{fb_id}", headers=headers).status_code == 200

        # 11. Report generate & delete
        rpt_res = client.post(
            "/api/reports/generate",
            headers=headers,
            json={"title": "CI Test Report", "report_type": "Semester Progress Summary", "notes": "All green."},
        )
        assert rpt_res.status_code == 200
        rpt_id = rpt_res.json()["reports"][0]["id"]
        assert client.delete(f"/api/reports/{rpt_id}", headers=headers).status_code == 200

        # 12. Profile & Preferences
        prof_res = client.patch("/api/profile", headers=headers, json={"full_name": "Dr. Test Researcher"})
        assert prof_res.status_code == 200
        assert prof_res.json()["user"]["full_name"] == "Dr. Test Researcher"

        # 13. Audit log & full workspace export
        audit_res = client.get("/api/audit-log", headers=headers)
        assert audit_res.status_code == 200
        assert len(audit_res.json()) >= 5

        export_res = client.get("/api/export", headers=headers)
        assert export_res.status_code == 200
        assert export_res.json()["user"]["email"] == email

        # 14. Consultations, Resources, User Access & Pilot Evaluations
        cons_res = client.post(
            "/api/consultations",
            headers=headers,
            json={
                "adviser_name": "Dr. Roberto Reyes",
                "date_label": "Dec 12, 2026 · 10:00 AM",
                "modality": "Online · Google Meet",
                "topic": "Final Chapter 5 Review",
                "notes": "Confirmed defense slides.",
                "follow_up": "Send slide deck.",
            },
        )
        assert cons_res.status_code == 200
        cons_id = cons_res.json()["consultations"][0]["id"]
        assert client.post(f"/api/consultations/{cons_id}/toggle", headers=headers).status_code == 200
        assert client.delete(f"/api/consultations/{cons_id}", headers=headers).status_code == 200

        res_add = client.post(
            "/api/resources",
            headers=headers,
            json={
                "title": "Defense Routing Form",
                "category": "Research Forms",
                "file_type": "PDF",
                "description": "Routing form.",
                "version": "v1",
                "content_preview": "Form body",
            },
        )
        assert res_add.status_code == 200
        resource_id = res_add.json()["resources"][0]["id"]
        assert client.patch(f"/api/resources/{resource_id}", headers=headers, json={"version": "v2"}).status_code == 200
        assert client.delete(f"/api/resources/{resource_id}", headers=headers).status_code == 200

        usr_add = client.post(
            "/api/users",
            headers=headers,
            json={
                "full_name": "Test Faculty",
                "email": "faculty@chmsu.edu.ph",
                "role": "Faculty Adviser",
                "program": "Graduate School",
            },
        )
        assert usr_add.status_code == 200
        managed_id = usr_add.json()["managed_users"][-1]["id"]
        assert client.patch(f"/api/users/{managed_id}", headers=headers, json={"active": False}).status_code == 200
        assert client.delete(f"/api/users/{managed_id}", headers=headers).status_code == 200

        eval_add = client.post(
            "/api/evaluations",
            headers=headers,
            json={
                "respondent_role": "Graduate Student",
                "program": "MS Education",
                "functionality": 5,
                "usability": 5,
                "accessibility": 4,
                "performance": 5,
                "security": 5,
                "usefulness": 5,
                "acceptance": 5,
                "comments": "Great platform.",
            },
        )
        assert eval_add.status_code == 200

        # 15. Cross-account Faculty <-> Graduate Student live sync
        new_student_signup = client.post(
            "/api/auth/signup",
            json={
                "full_name": "Synced Graduate Student",
                "email": "synced.student@chmsu.edu.ph",
                "password": "StudentSync@2026",
                "role": "Graduate Student",
                "program": "Master of Science in Education",
            },
        )
        assert new_student_signup.status_code == 201
        student_id = new_student_signup.json()["user"]["id"]
        student_headers = {"Authorization": f"Bearer {new_student_signup.json()['token']}"}

        # Student creates a topic
        st_topic = client.post(
            "/api/topics",
            headers=student_headers,
            json={
                "title": "Cross-Synced Thesis Topic",
                "category": "Thesis",
                "adviser": "Dr. Roberto Reyes",
                "ethics_code": "CHMSU-REC-2026-500",
                "abstract": "Testing live Faculty sync.",
                "phase": "Proposal",
                "progress": 30,
            },
        )
        assert st_topic.status_code == 200

        # Faculty logs in and sees the newly signed-up student in managed_users
        fac_login = client.post(
            "/api/auth/login",
            json={"email": "roberto.reyes@chmsu.edu.ph", "password": "Adviser@2026"},
        )
        assert fac_login.status_code == 200
        fac_headers = {
            "Authorization": f"Bearer {fac_login.json()['token']}",
            "X-Target-Student-Id": str(student_id),
        }
        fac_dash = client.get("/api/dashboard", headers=fac_headers).json()
        assert any(u["email"] == "synced.student@chmsu.edu.ph" for u in fac_dash["managed_users"])
        assert any(t["title"] == "Cross-Synced Thesis Topic" for t in fac_dash["research_topics"])

        # Faculty posts adviser feedback to the student & publishes a shared resource
        assert client.post(
            "/api/feedback",
            headers=fac_headers,
            json={
                "adviser_name": "Dr. Roberto Reyes",
                "comment": "Great start on your proposal!",
                "section": "Chapter 1",
            },
        ).status_code == 200
        assert client.post(
            "/api/resources",
            headers=fac_headers,
            json={
                "title": "Faculty Synced Rubric 2026",
                "category": "Research Guidelines",
                "file_type": "PDF",
                "description": "Shared rubric for all graduate students.",
                "version": "v1",
                "content_preview": "Rubric details.",
            },
        ).status_code == 200

        # Student immediately sees Faculty's feedback AND the new shared resource
        student_refreshed = client.get("/api/dashboard", headers=student_headers).json()
        assert any(f["comment"] == "Great start on your proposal!" for f in student_refreshed["feedback"])
        assert any(r["title"] == "Faculty Synced Rubric 2026" for r in student_refreshed["resources"])

    print("ALL 15 BACKEND END-TO-END TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
