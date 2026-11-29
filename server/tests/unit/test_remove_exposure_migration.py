# AI-generated with GPT-6, 2026-11-26, reviewed by Seoyeon Heo
# Changed: 거부 음식 테이블 계약 반영
# AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo
# Changed: 감각 프로필과 거부 음식 마이그레이션 연결 검증
# AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
# Changed: 화면 디자인 및 식사 흐름 개선
# AI-generated with GPT-6, 2026-10-23, reviewed by Haechan Jung
# AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo
# AI-generated with Claude Sonnet 5.5, 2026-10-31, reviewed by Jaemin Kim
# Changed: 마이그레이션 head 단언을 0024 로 갱신
# AI-generated with Claude Sonnet 5.5, 2026-11-03, reviewed by Jaemin Kim
# Changed: 식생활 유형·선택 조리 방법 마이그레이션(0025) 이력과 SQL 검증
# AI-generated with GPT-6, 2026-11-09, reviewed by Haechan Jung
# Changed: 추가 추천 마이그레이션 연결 확인
# AI-generated with GPT-6, 2026-11-24, reviewed by Haechan Jung
# Changed: 재료 적재 상태와 최신 main의 마이그레이션 병합 이력 검증
# AI-generated with GPT-6, 2026-11-15, reviewed by Haechan Jung
# Changed: 익숙한 음식 응답 마이그레이션 이력 연결 확인
# AI-generated with GPT-6, 2026-11-18, reviewed by Haechan Jung
# Changed: 추천 보관 해제 마이그레이션 이력 연결 확인
# AI-generated with GPT-6, 2026-11-17, reviewed by Haechan Jung
# Changed: 선택 장소 마이그레이션 head와 이전 이력 연결 확인
# AI-generated with Claude Opus 5.5, 2026-11-29, reviewed by Jaemin Kim
# Changed: 추천 근거 음식 선택값 마이그레이션(0035) head 와 SQL 검증, revision ID 길이 검사

"""Unit: 마이그레이션의 이력·SQL 생성 계약. DB 적용이나 Postgres 동작은 검사하지 않는다."""

from io import StringIO
from pathlib import Path
from runpy import run_path

from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory

MIGRATIONS = Path(__file__).resolve().parents[2] / "migrations"


def test_every_revision_id_fits_the_alembic_version_column():
    # Postgres 의 alembic_version.version_num 은 VARCHAR(32) 다.
    # 더 길면 upgrade 가 버전을 기록하다 실패한다.
    scripts = ScriptDirectory(str(MIGRATIONS))
    too_long = [rev.revision for rev in scripts.walk_revisions() if len(rev.revision) > 32]
    assert too_long == []


def test_removal_joins_both_existing_heads():
    scripts = ScriptDirectory(str(MIGRATIONS))
    assert scripts.get_heads() == ["0035_optional_origin_food"]
    assert (
        scripts.get_revision("0035_optional_origin_food").down_revision == "0034_refused_food_table"
    )
    assert scripts.get_revision("0032_refused_foods").down_revision == "0031_sensory_profile"
    assert (
        scripts.get_revision("0031_sensory_profile").down_revision
        == "0030_merge_ingredient_catalog"
    )
    assert set(scripts.get_revision("0030_merge_ingredient_catalog").down_revision) == {
        "0027_ingredient_catalog_state",
        "0029_optional_meal_setting",
    }
    assert (
        scripts.get_revision("0027_ingredient_catalog_state").down_revision
        == "0026_recommendation_retry"
    )
    assert (
        scripts.get_revision("0029_optional_meal_setting").down_revision
        == "0028_saved_suggestion_removal"
    )
    assert (
        scripts.get_revision("0028_saved_suggestion_removal").down_revision
        == "0027_safe_foods_answer"
    )
    assert (
        scripts.get_revision("0027_safe_foods_answer").down_revision == "0026_recommendation_retry"
    )
    assert scripts.get_revision("0026_recommendation_retry").down_revision == "0025_dietary_pattern"
    assert scripts.get_revision("0025_dietary_pattern").down_revision == "0024_food_recommendations"
    assert (
        scripts.get_revision("0017_meal_ingredients").down_revision
        == "0016_remove_profile_questions"
    )
    assert scripts.get_revision("0012_mock_ingredients").down_revision == "0011_onboarding"
    assert scripts.get_revision("0011_onboarding").down_revision == "0010_bigint_user_ids"
    assert scripts.get_revision("0010_bigint_user_ids").down_revision == "0009_food_confirmation"
    assert set(scripts.get_revision("0005_remove_exposure").down_revision) == {
        "0004_final_abc_fields",
        "0004_user_email_change",
    }


def test_profile_answer_removal_preserves_other_categories_and_restores_empty_columns():
    migration = run_path(str(MIGRATIONS / "versions" / "20261027_1000_remove_profile_questions.py"))
    assert migration["down_revision"] == "0015_remove_dietary_approaches"
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    sql = output.getvalue()
    assert sql.count("DELETE FROM") == 1
    assert (
        "DELETE FROM user_profile_choices WHERE category IN "
        "('difficult_texture','difficult_taste','presentation_preference')" in sql
    )
    constraint = sql.split("ADD CONSTRAINT ck_user_profile_choices_category", 1)[1]
    assert "CHECK (category IN ('allergy','restriction','family_food'))" in constraint
    assert "ALTER TABLE user_profiles DROP COLUMN smell_sensitivity" in sql
    assert "ALTER TABLE user_profiles DROP COLUMN preferred_temperature" in sql
    assert "ALTER TABLE user_profiles DROP COLUMN new_food_response" in sql
    assert "meal_reviews" not in sql
    assert "safe_foods" not in sql

    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    sql = output.getvalue()
    assert "ADD COLUMN smell_sensitivity VARCHAR" in sql
    assert "ADD COLUMN preferred_temperature VARCHAR" in sql
    assert "ADD COLUMN new_food_response VARCHAR" in sql
    for category in ("difficult_texture", "difficult_taste", "presentation_preference"):
        assert f"'{category}'" in sql
    assert "NOT NULL" not in sql
    assert "INSERT" not in sql
    assert "DELETE" not in sql


def test_retired_profile_category_removal_is_scoped_and_tightens_the_constraint():
    migration = run_path(
        str(MIGRATIONS / "versions" / "20261026_1000_remove_dietary_approaches.py")
    )
    assert migration["down_revision"] == "0014_contract_schema"
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    sql = output.getvalue()
    deletion = "DELETE FROM user_profile_choices WHERE category = 'dietary_approach'"
    assert sql.count("DELETE FROM") == 1
    assert deletion in sql
    assert sql.index(deletion) < sql.index("ADD CONSTRAINT ck_user_profile_choices_category")
    constraint = sql.split("ADD CONSTRAINT ck_user_profile_choices_category", 1)[1]
    assert "dietary_approach" not in constraint
    for category in (
        "allergy",
        "restriction",
        "family_food",
        "difficult_texture",
        "difficult_taste",
        "presentation_preference",
    ):
        assert f"'{category}'" in constraint

    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    sql = output.getvalue()
    assert "'dietary_approach'" in sql
    assert "INSERT" not in sql
    assert "DELETE" not in sql


def test_bigint_user_migration_recreates_users_with_identity():
    migration = run_path(str(MIGRATIONS / "versions" / "20261021_1000_bigint_user_ids.py"))
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    sql = output.getvalue()
    assert sql.index("DROP TABLE users") < sql.index("CREATE TABLE users")
    assert "id BIGINT GENERATED BY DEFAULT AS IDENTITY" in sql
    assert "CREATE UNIQUE INDEX ix_users_email" in sql


def test_food_confirmation_migration_preserves_provenance_before_dropping_origin():
    migration = run_path(str(MIGRATIONS / "versions" / "20261019_1600_food_confirmation.py"))
    assert migration["down_revision"] == "0008_remove_food_traits"
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    sql = output.getvalue()
    assert "ADD COLUMN confirmed BOOLEAN DEFAULT false NOT NULL" in sql
    confirmation = sql.index("UPDATE meal_foods SET confirmed = (source = 'parent')")
    provenance = sql.index("UPDATE meal_foods SET source = COALESCE(origin, source)")
    removal = sql.index("DROP COLUMN origin")
    assert confirmation < provenance < removal
    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    sql = output.getvalue()
    assert sql.index("SET origin = source") < sql.index("SET source = 'parent'")
    assert "DROP COLUMN confirmed" in sql


def test_removal_sql_and_empty_column_restore():
    migration = run_path(str(MIGRATIONS / "versions" / "20261019_1200_remove_exposure.py"))
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    assert "ALTER TABLE meal_reviews DROP COLUMN goal_feedback" in output.getvalue()
    assert "ALTER TABLE meal_logs DROP COLUMN exposure_food_id" in output.getvalue()
    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    assert "ALTER TABLE meal_logs ADD COLUMN exposure_food_id VARCHAR(80)" in output.getvalue()
    assert "ALTER TABLE meal_reviews ADD COLUMN goal_feedback VARCHAR(20)" in output.getvalue()
    assert "UPDATE" not in output.getvalue()


def test_boolean_feedback_migration_generates_conversion_sql():
    migration = run_path(str(MIGRATIONS / "versions" / "20261019_1300_boolean_feedback.py"))
    assert migration["down_revision"] == "0005_remove_exposure"
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    sql = output.getvalue()
    assert "UPDATE meal_reviews" in sql
    assert "jsonb_each(meal_reviews.suggestion_feedback::jsonb)" in sql
    assert "'{\"tried\": true}'::jsonb" in sql
    assert "'{\"tried\": false}'::jsonb" in sql
    assert "ELSE value" in sql
    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    assert "value -> 'tried' = 'true'::jsonb" in output.getvalue()
    assert "value -> 'tried' = 'false'::jsonb" in output.getvalue()


def test_food_history_removal_sql_and_nullable_restore():
    migration = run_path(str(MIGRATIONS / "versions" / "20261019_1400_remove_food_history.py"))
    assert migration["down_revision"] == "0006_boolean_feedback"
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    assert output.getvalue().strip() == "ALTER TABLE meal_foods DROP COLUMN history;"
    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    assert output.getvalue().strip() == "ALTER TABLE meal_foods ADD COLUMN history VARCHAR(20);"


def test_food_traits_removal_preserves_review_reasons_and_restores_empty_objects():
    migration = run_path(str(MIGRATIONS / "versions" / "20261019_1500_remove_food_traits.py"))
    assert migration["down_revision"] == "0007_remove_food_history"
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    assert output.getvalue().strip() == "ALTER TABLE meal_foods DROP COLUMN traits;"
    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    sql = output.getvalue()
    assert "ALTER TABLE meal_foods ADD COLUMN traits JSON DEFAULT '{}' NOT NULL" in sql
    assert "ALTER TABLE meal_foods ALTER COLUMN traits DROP DEFAULT" in sql
    assert "meal_reviews" not in sql


def test_dietary_pattern_migration_adds_nullable_column_and_optional_preparation():
    migration = run_path(str(MIGRATIONS / "versions" / "20261103_1000_dietary_pattern.py"))
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    sql = output.getvalue()
    assert "ALTER TABLE user_profiles ADD COLUMN dietary_pattern VARCHAR(30);" in sql
    assert "ALTER TABLE user_profile_safe_foods ALTER COLUMN preparation DROP NOT NULL;" in sql
    assert "DELETE" not in sql
    assert "UPDATE" not in sql

    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    sql = output.getvalue()
    # NOT NULL 로 되돌리기 전에 비어 있는 조리 방법을 채워야 한다.
    assert sql.index("SET preparation = ''") < sql.index("SET NOT NULL")
    assert "ALTER TABLE user_profiles DROP COLUMN dietary_pattern;" in sql


def test_recommendation_retry_migration_preserves_existing_data_and_limits_each_food():
    migration = run_path(str(MIGRATIONS / "versions" / "20261109_1000_recommendation_retry.py"))
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    sql = output.getvalue()
    assert "CREATE TABLE food_recommendation_retries" in sql
    assert "PRIMARY KEY (food_id)" in sql
    assert "UNIQUE (dismissed_id)" in sql
    assert "UNIQUE (replacement_id)" in sql
    assert "replacement_id BIGINT," in sql  # Additional generation is optional.
    assert sql.count("ON DELETE CASCADE ON UPDATE CASCADE") == 3
    statements = [statement.strip() for statement in sql.split(";") if statement.strip()]
    # One CREATE statement only: no inferred history or changes to existing records.
    assert len(statements) == 1
    assert statements[0].startswith("CREATE TABLE food_recommendation_retries")

    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    assert output.getvalue().strip() == "DROP TABLE food_recommendation_retries;"


def test_optional_recommendation_origin_only_relaxes_the_column_and_restores_it():
    migration = run_path(
        str(MIGRATIONS / "versions" / "20261127_1000_optional_recommendation_origin.py")
    )
    output = StringIO()
    context = MigrationContext.configure(
        dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
    )
    with Operations.context(context):
        migration["upgrade"]()
    # 기존 추천은 그대로 두고 컬럼 제약만 푼다.
    assert (
        output.getvalue().strip()
        == "ALTER TABLE food_recommendations ALTER COLUMN origin_food_id DROP NOT NULL;"
    )

    output.seek(0)
    output.truncate()
    with Operations.context(context):
        migration["downgrade"]()
    sql = output.getvalue()
    # NOT NULL 로 되돌리기 전에 근거 음식이 없는 홈 화면 추천을 지워야 한다.
    deletion = sql.index("DELETE FROM food_recommendations WHERE origin_food_id IS NULL")
    assert deletion < sql.index("ALTER COLUMN origin_food_id SET NOT NULL")
