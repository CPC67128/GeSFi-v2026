import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { NewExpenseForm, type ExpenseInitialValues } from "../../new/new-expense-form";
import { updateExpense } from "./actions";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type Props = { params: Promise<{ accountId: string; recordGroupId: string }> };

export default async function EditExpensePage({ params }: Props) {
  const { accountId, recordGroupId } = await params;
  const session = await auth();
  const userId = session!.user.id;
  const t = await getTranslations("EditExpensePage");

  const records = await prisma.bf_record.findMany({
    where: { record_group_id: recordGroupId, account_id: accountId, marked_as_deleted: false },
    orderBy: { creation_date: "asc" },
  });
  if (records.length === 0) notFound();

  const recordType = Number(records[0].record_type);
  if (records.some((r) => ![12, 22].includes(Number(r.record_type)))) notFound();

  const recordCategoryIds = [...new Set(records.map((r) => r.category_id).filter(Boolean))];

  // The usual categories for the session user, plus any category the record
  // already uses (inactive ones, or the partner's private categories).
  const categories = await prisma.bf_category.findMany({
    where: {
      OR: [
        {
          OR: [{ link_type: "DUO" }, { link_type: "USER", link_id: userId }],
          marked_as_inactive: { not: 1 },
        },
        { category_id: { in: recordCategoryIds } },
      ],
    },
    orderBy: [{ type: "asc" }, { sort_order: "asc" }],
    select: { category_id: true, category: true, type: true, link_type: true, sort_order: true },
  });

  const formulas: Record<string, string> = {};
  const charges: Record<string, number> = {};
  for (const r of records) {
    if (r.category_id in formulas) continue; // duplicates are dropped on save
    formulas[r.category_id] = Number(r.amount ?? 0).toFixed(2);
    const charge = Number(r.charge);
    charges[r.category_id] = r.user_id === userId ? charge : 100 - charge;
  }

  const initialValues: ExpenseInitialValues = {
    date: records[0].record_date.toISOString().split("T")[0],
    designation: records[0].designation,
    confirmed: records[0].confirmed,
    formulas,
    charges,
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <Link
          href={`/accounts/${accountId}`}
          className="inline-flex items-center justify-center h-9 w-9 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors"
        >
          <ArrowLeft size={16} />
        </Link>
        <h2 className="text-xl font-bold">{t("title")}</h2>
      </div>

      <NewExpenseForm
        accountId={accountId}
        categories={categories}
        initialMode={recordType === 12 ? "income" : "expense"}
        initialValues={initialValues}
        serverAction={updateExpense.bind(null, accountId, recordGroupId)}
      />
    </div>
  );
}
