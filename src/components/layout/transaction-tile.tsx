import Link from "next/link";
import { Pencil } from "lucide-react";
import { ConfirmButton } from "./confirm-button";
import { DeleteButton } from "./delete-button";

export type TransactionLine = { category: string; amount: number; userCharge?: number };

export type Transaction = {
  record_group_id: string;
  designation: string;
  record_date: Date;
  record_type: number;
  confirmed: boolean;
  userName: string;
  total: number;
  lines: TransactionLine[];
};

// 10 = credit (transfer in), 12 = income, 22 = expense
export function TransactionTile({
  transaction,
  accountId,
  showConfirmation,
  editable = false,
}: {
  transaction: Transaction;
  accountId: string;
  showConfirmation: boolean;
  editable?: boolean;
}) {
  const isCredit = transaction.record_type === 10 || transaction.record_type === 12;

  const formattedDate = new Date(transaction.record_date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const formattedTotal = transaction.total.toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
  });

  return (
    <div className={`flex flex-col rounded-lg border p-4 gap-2 transition-colors ${
      transaction.record_type === 10
        ? "bg-blue-50 hover:bg-blue-100 border-blue-200"
        : transaction.record_type === 20
        ? "bg-red-50 hover:bg-red-100 border-red-200"
        : "bg-card hover:bg-accent/50"
    }`}>
      {/* Designation + total */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-1 min-w-0">
          <span className="text-sm font-medium truncate">{transaction.designation}</span>
          {editable && (transaction.record_type === 12 || transaction.record_type === 22) && (
            <Link
              href={`/accounts/${accountId}/edit/${transaction.record_group_id}`}
              title="Modifier"
              className="inline-flex shrink-0 items-center justify-center h-5 w-5 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              <Pencil size={12} />
            </Link>
          )}
        </div>
        <span
          className={
            isCredit
              ? "text-sm font-semibold shrink-0 text-blue-600 dark:text-blue-400"
              : "text-sm font-semibold shrink-0 text-red-600 dark:text-red-400"
          }
        >
          {isCredit ? "+" : "−"}
          {formattedTotal}
        </span>
      </div>

      {/* Date + actions */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{formattedDate} · {transaction.userName}</span>
        <div className="flex items-center gap-1">
          {showConfirmation && (
            <ConfirmButton
              recordGroupId={transaction.record_group_id}
              accountId={accountId}
              confirmed={transaction.confirmed}
            />
          )}
          <DeleteButton
            recordGroupId={transaction.record_group_id}
            accountId={accountId}
          />
        </div>
      </div>

      {/* Category lines */}
      {transaction.lines.some((l) => l.category) && (
        <div className="flex flex-col gap-0.5 border-t pt-2 mt-1">
          {transaction.lines
            .filter((l) => l.category)
            .map((line, i) => (
              <div key={i} className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="truncate">
                  {line.category}
                  {line.userCharge !== undefined && (
                    <span className="ml-1 opacity-60">({line.userCharge}%/{100 - line.userCharge}%)</span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums ml-2">
                  {line.amount.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
                </span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
