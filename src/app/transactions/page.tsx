import Link from "next/link";
import { RowDataPacket } from "mysql2";
import { Receipt, Lock, Package } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { LogoutButton } from "@/components/LogoutButton";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const user = getSessionUser();

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-card space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-blush-soft flex items-center justify-center text-espresso">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl text-espresso">My Transactions</h1>
          <p className="text-sm text-cocoa/75">
            Sign in to view your wallet credits, refunds, and online Razorpay payment ledger.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pool = getPool();
  const [txRows] = await pool.query<RowDataPacket[]>(
    `
    SELECT customer_transaction_id, order_id, description, amount, date_added
    FROM oc_customer_transaction
    WHERE customer_id = ?
    ORDER BY customer_transaction_id DESC
    LIMIT 50
    `,
    [user.customerId]
  );

  const balance = txRows.reduce((acc, r) => acc + Number(r.amount || 0), 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-blush/60 mb-8">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
            LEDGER · {user.firstname} {user.lastname}
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl text-espresso">
            My Transactions
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-4 py-2 rounded-full bg-blush-soft text-xs font-semibold text-espresso">
            Total Ledger: ₹{Math.round(balance).toLocaleString("en-IN")}
          </div>
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white border border-blush text-espresso text-xs font-semibold hover:bg-blush-soft"
          >
            <Package className="w-3.5 h-3.5" />
            <span>My Orders</span>
          </Link>
          <LogoutButton variant="solid" />
        </div>
      </div>

      {txRows.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white/85 border border-blush/50 text-center">
          <Receipt className="w-10 h-10 text-espresso/60 mx-auto mb-3" />
          <p className="font-serif text-2xl text-espresso mb-1">
            No transactions recorded yet
          </p>
          <p className="text-sm text-cocoa/70">
            Online Razorpay payments and store credits linked to your account will show here.
          </p>
        </div>
      ) : (
        <div className="rounded-3xl bg-white/90 border border-blush/55 shadow-card overflow-hidden">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-blush-soft/75 text-espresso font-semibold">
              <tr>
                <th className="py-3.5 px-5">Date</th>
                <th className="py-3.5 px-5">Order</th>
                <th className="py-3.5 px-5">Description</th>
                <th className="py-3.5 px-5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blush/40">
              {txRows.map((tx) => (
                <tr key={tx.customer_transaction_id} className="hover:bg-ivory/70">
                  <td className="py-3.5 px-5 text-cocoa/75 whitespace-nowrap">
                    {new Date(tx.date_added).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="py-3.5 px-5 font-medium text-espresso">
                    {tx.order_id ? `#${tx.order_id}` : "—"}
                  </td>
                  <td className="py-3.5 px-5 text-cocoa/85">{tx.description}</td>
                  <td className="py-3.5 px-5 text-right font-bold text-espresso whitespace-nowrap">
                    ₹{Math.round(Number(tx.amount)).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
