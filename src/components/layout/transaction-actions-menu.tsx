"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, EllipsisVertical, Pencil, Trash2, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteTransaction } from "./delete-action";

// editHref: shown as "Modifier" only when the transaction is editable.
type Props = { recordGroupId: string; accountId: string; editHref?: string };

// Per-transaction "⋮" menu. Delete still asks for an inline confirmation
// once picked from the menu.
export function TransactionActionsMenu({ recordGroupId, accountId, editHref }: Props) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (confirmingDelete) {
    return (
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Supprimer&nbsp;?</span>
        <button
          onClick={() => startTransition(() => deleteTransaction(recordGroupId, accountId))}
          disabled={isPending}
          title="Confirmer la suppression"
          className="inline-flex items-center justify-center h-6 w-6 rounded text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40"
        >
          <Check size={13} />
        </button>
        <button
          onClick={() => setConfirmingDelete(false)}
          title="Annuler"
          className="inline-flex items-center justify-center h-6 w-6 rounded hover:bg-accent transition-colors"
        >
          <X size={13} />
        </button>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex items-center justify-center h-6 w-6 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors">
        <EllipsisVertical size={13} />
        <span className="sr-only">Plus d&apos;actions</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {editHref && (
          <DropdownMenuItem render={<Link href={editHref} />}>
            <Pencil />
            Modifier
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onClick={() => setConfirmingDelete(true)}>
          <Trash2 />
          Supprimer
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
