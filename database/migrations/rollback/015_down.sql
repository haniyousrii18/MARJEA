-- Rollback for 015_account_deletion_audit_erasure.sql: restore the 002 guard, under which
-- actor_email can never be erased. (Emails already erased stay erased; nothing is restored.)
CREATE OR REPLACE FUNCTION naseej_audit_logs_guard() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'audit_logs is append-only: DELETE is not permitted' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NEW.id = OLD.id
       AND NEW.actor_email IS NOT DISTINCT FROM OLD.actor_email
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
