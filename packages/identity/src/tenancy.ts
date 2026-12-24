// Organisation tenancy + roles. Data is stored per organisation, so another org's rows are structurally unreachable.
// Every call re-checks membership; the role a caller claims is ignored (a forged Principal gains nothing).
import { randomUUID } from 'node:crypto';

export const ROLES = ['owner', 'admin', 'member', 'viewer'] as const;
export type Role = (typeof ROLES)[number];
export type Permission = 'data:read' | 'data:write' | 'members:manage';
const GRANTS: Record<Role, readonly Permission[]> = {
  owner: ['data:read', 'data:write', 'members:manage'],
  admin: ['data:read', 'data:write', 'members:manage'],
  member: ['data:read', 'data:write'],
  viewer: ['data:read'],
};
export interface Principal { readonly userId: string; readonly orgId: string }
export interface WatchItem { id: string; orgId: string; entityId: string; createdBy: string }

export function createTenancy() {
  const members = new Map<string, Map<string, Role>>(); // orgId -> userId -> role
  const items = new Map<string, Map<string, WatchItem>>(); // orgId -> itemId -> item

  const roleOf = (p: Principal): Role => {
    const r = members.get(p.orgId)?.get(p.userId);
    if (!r) throw new Error('forbidden');
    return r;
  };
  const need = (p: Principal, perm: Permission): Role => {
    const r = roleOf(p);
    if (!GRANTS[r].includes(perm)) throw new Error('forbidden');
    return r;
  };
  const ownerCount = (orgId: string) => [...(members.get(orgId)?.values() ?? [])].filter((r) => r === 'owner').length;

  return {
    createOrg(userId: string): Principal {
      const orgId = randomUUID();
      members.set(orgId, new Map([[userId, 'owner']]));
      items.set(orgId, new Map());
      return { userId, orgId };
    },
    /** Context switch: succeeds only for real members. */
    principalFor(userId: string, orgId: string): Principal { roleOf({ userId, orgId }); return { userId, orgId }; },
    setRole(actor: Principal, userId: string, role: Role): void {
      const actorRole = need(actor, 'members:manage');
      if (!ROLES.includes(role)) throw new Error('invalid_role');
      const org = members.get(actor.orgId)!;
      if ((role === 'owner' || org.get(userId) === 'owner') && actorRole !== 'owner') throw new Error('forbidden');
      if (org.get(userId) === 'owner' && role !== 'owner' && ownerCount(actor.orgId) === 1) throw new Error('last_owner');
      org.set(userId, role);
    },
    removeMember(actor: Principal, userId: string): void {
      const actorRole = need(actor, 'members:manage');
      const org = members.get(actor.orgId)!;
      if (org.get(userId) === 'owner' && actorRole !== 'owner') throw new Error('forbidden');
      if (org.get(userId) === 'owner' && ownerCount(actor.orgId) === 1) throw new Error('last_owner');
      org.delete(userId);
    },
    watchlist(p: Principal) {
      const bag = () => items.get(p.orgId)!; // safe: need() proved the org exists
      return {
        list(): WatchItem[] { need(p, 'data:read'); return [...bag().values()]; },
        get(id: string): WatchItem {
          need(p, 'data:read');
          const it = bag().get(id);
          if (!it) throw new Error('not_found'); // same error for "missing" and "someone else's"
          return it;
        },
        add(entityId: string): WatchItem {
          need(p, 'data:write');
          if (typeof entityId !== 'string' || entityId.length < 1 || entityId.length > 128) throw new Error('invalid_entity');
          const it = { id: randomUUID(), orgId: p.orgId, entityId, createdBy: p.userId };
          bag().set(it.id, it);
          return it;
        },
        remove(id: string): void { need(p, 'data:write'); if (!bag().delete(id)) throw new Error('not_found'); },
      };
    },
  };
}
