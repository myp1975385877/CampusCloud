import { api } from "@/lib/api";

export async function assignOrgMemberRole(
  organizationId: string,
  email: string,
  name: string,
  role: "ORG_ADMIN" | "ADVISOR",
  extras?: { phone?: string },
) {
  const trimmedEmail = email.trim();
  const trimmedName = name.trim();
  if (!trimmedEmail || !trimmedName) return;

  const members = await api.getMembers(organizationId);
  const existing = members.find(
    (m) => m.user.email.toLowerCase() === trimmedEmail.toLowerCase(),
  );

  if (existing) {
    await api.assignMemberRole(existing.id, role);
    const patch: { name?: string; phone?: string } = { name: trimmedName };
    if (extras?.phone !== undefined) patch.phone = extras.phone.trim();
    await api.updateMember(existing.id, patch);
    return existing.id;
  }

  const created = await api.createMember(organizationId, {
    email: trimmedEmail,
    name: trimmedName,
    role,
    phone: extras?.phone?.trim() || undefined,
  });
  return created.id;
}
