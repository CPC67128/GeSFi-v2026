"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";

const EDITABLE_TYPES = new Set([12, 22]);

export async function updateExpense(
  accountId: string,
  recordGroupId: string,
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const session = await auth();
  if (!session?.user?.id) return "Non authentifié.";

  const designation = (formData.get("designation") as string)?.trim();
  const dateStr = formData.get("date") as string;
  const confirmed = formData.get("confirmed") === "on";
  const recordType = formData.get("mode") === "income" ? 12 : 22;

  if (!designation) return "Le libellé est obligatoire.";
  if (!dateStr) return "La date est obligatoire.";

  const existing = await prisma.bf_record.findMany({
    where: { record_group_id: recordGroupId, account_id: accountId, marked_as_deleted: false },
    orderBy: { creation_date: "asc" },
  });
  if (existing.length === 0) return "Transaction introuvable.";
  if (existing.some((r) => !EDITABLE_TYPES.has(Number(r.record_type)))) {
    return "Seules les dépenses et les revenus peuvent être modifiés.";
  }

  // Keep the original author: charge is stored from the author's point of view,
  // while the form shows it from the session user's point of view.
  const authorId = existing[0].user_id;
  const toStoredCharge = (formCharge: number) =>
    authorId === session.user.id ? formCharge : 100 - formCharge;

  const lines = new Map<string, { amount: number; charge: number }>();
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("amount_")) continue;
    const amount = parseFloat(value as string);
    if (!amount || amount <= 0) continue;

    const categoryId = key.replace("amount_", "");
    const raw = parseInt((formData.get(`charge_${categoryId}`) as string) ?? "0", 10);
    const formCharge = isNaN(raw) ? 0 : Math.min(100, Math.max(0, raw));
    lines.set(categoryId, { amount, charge: toStoredCharge(formCharge) });
  }

  if (lines.size === 0) return "Saisissez un montant pour au moins une catégorie.";

  const recordDate = new Date(dateStr);
  const common = {
    record_date: recordDate,
    record_date_month: recordDate.getMonth() + 1,
    record_date_year: recordDate.getFullYear(),
    designation,
    record_type: recordType,
    confirmed,
  };

  // Update the first existing line per category; soft-delete the rest (removed
  // categories and any duplicates); create lines for newly filled categories.
  const handled = new Set<string>();
  const ops = [];
  for (const r of existing) {
    const line = lines.get(r.category_id);
    if (line && !handled.has(r.category_id)) {
      handled.add(r.category_id);
      ops.push(
        prisma.bf_record.update({
          where: { record_id: r.record_id },
          data: { ...common, amount: line.amount, charge: line.charge },
        })
      );
    } else {
      ops.push(
        prisma.bf_record.update({
          where: { record_id: r.record_id },
          data: { marked_as_deleted: true },
        })
      );
    }
  }
  for (const [categoryId, line] of lines) {
    if (handled.has(categoryId)) continue;
    ops.push(
      prisma.bf_record.create({
        data: {
          ...common,
          record_id: randomUUID(),
          record_group_id: recordGroupId,
          account_id: accountId,
          user_id: authorId,
          amount: line.amount,
          charge: line.charge,
          actor: 0,
          category_id: categoryId,
          marked_as_deleted: false,
          flag_1: 0,
          flag_2: 0,
          flag_3: 0,
        },
      })
    );
  }

  await prisma.$transaction(ops);

  revalidatePath("/", "layout");
  redirect(`/accounts/${accountId}`);
}
