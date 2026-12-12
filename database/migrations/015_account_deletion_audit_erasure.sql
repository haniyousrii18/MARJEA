-- 015: account deletion — erasing the actor's email from the audit log.
-- The audit guard from 002 makes audit_logs append-only: the only update it allows is the
-- foreign-key SET NULL of organization_id / actor_id when those rows are deleted. Account
-- deletion (Settings > Privacy & sharing) also has to remove the deleted person's email
-- from their audit rows, or the trail keeps identifying someone whose record is gone.
-- This widens the guard by exactly one case: actor_email may be set to NULL (erased),
-- never changed to another value. Everything else stays append-only, and DELETE is
-- still refused. Rollback: database/migrations/rollback/015_down.sql.
CREATE OR REPLACE FUNCTION naseej_audit_logs_guard() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'audit_logs is append-only: DELETE is not permitted' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NEW.id = OLD.id
       AND (NEW.actor_email IS NULL OR NEW.actor_email IS NOT DISTINCT FROM OLD.actor_email)
       AND NEW.actor_role IS NOT DISTINCT FROM OLD.actor_role
       AND NEW.action = OLD.action
       AND NEW.resource_type = OLD.resource_type
       AND NEW.resource_id IS NOT DISTINCT FROM OLD.resource_id
       AND NEW.ip_address IS NOT DISTINCT FROM OLD.ip_address
       AND NEW.details = OLD.details
       AND NEW.created_at = OLD.created_at
       AND (NEW.organization_id IS NULL OR NEW.organization_id IS NOT DISTINCT FROM OLD.organization_id)
       AND (NEW.actor_id IS NULL OR NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id) THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'audit_logs is append-only: UPDATE is not permitted' USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;
