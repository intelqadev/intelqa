"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Banner, Dialog, Skeleton } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { OwnerOnly } from "@/components/partner/centre";
import { LoadError, PageHead, Panel } from "@/components/partner/bits";
import { BankForm } from "@/components/partner/bank-form";
import type { BankInfo } from "@/components/partner/types";

export default function BankPage() {
  return (
    <OwnerOnly>
      <BankInner />
    </OwnerOnly>
  );
}

/** T19: where payouts go, and a change waiting for IntelQA's approval. */
function BankInner() {
  const { data, error, loading, reload } = useApi<BankInfo>("/partner/bank");
  const [open, setOpen] = useState(false);

  return (
    <>
      <PageHead title="Bank account" />
      <div className="flex max-w-[520px] flex-col gap-4">
        {loading && !data ? (
          <Skeleton className="h-[150px] rounded-[20px]" />
        ) : !data ? (
          <LoadError error={error} onRetry={reload} what="your bank account" />
        ) : (
          <>
            <Panel title="Where we pay you">
              {data.bankName ? (
                <div className="flex flex-col gap-0.5">
                  <strong className="text-[17px]">
                    {data.bankName}
                    {data.last4 ? `, ending ${data.last4}` : ""}
                  </strong>
                  {data.accountName && <span className="text-[13px] text-ink2 uppercase">{data.accountName}</span>}
                </div>
              ) : (
                <p className="text-[15px] text-ink2">No account yet. Add one so Paystack can pay you.</p>
              )}
              <div>
                <Button kind="secondary" size="md" disabled={!!data.pending} onClick={() => setOpen(true)}>
                  {data.bankName ? "Change account" : "Add account"}
                </Button>
              </div>
            </Panel>
            {data.pending && (
              <Banner tone="warn" icon="stopwatch" title={`Your change to ${data.pending.bankName} is waiting`}>
                Until IntelQA approves it, payouts keep going to the account above.
              </Banner>
            )}
          </>
        )}
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} label="Change account">
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-[26px] leading-tight font-extrabold">Change account</h2>
          <BankForm
            endpoint={data?.bankName ? "/partner/bank-change" : "/partner/bank"}
            checkLine="Check this is your centre before you save."
            note={data?.bankName ? "IntelQA checks every change before payouts move." : undefined}
            onSaved={() => {
              setOpen(false);
              reload();
            }}
            footer={(button) => (
              <div className="flex items-center gap-2 pt-2">
                <div className="flex-1">{button}</div>
                <Button kind="quiet" onClick={() => setOpen(false)}>Cancel</Button>
              </div>
            )}
          />
        </div>
      </Dialog>
    </>
  );
}
