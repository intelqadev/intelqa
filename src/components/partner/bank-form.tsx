"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Field } from "@/components/ui/form";
import { Banner } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon, Spinner } from "@/components/ui/icon";
import { Select } from "./controls";
import type { Bank } from "./types";

type Lookup = { key: string; name?: string; error?: string };

/**
 * T5 / M3: bank and account number. Once the number has 10 digits we look the name up with
 * Paystack ("Looking up the account name"), then show it in green to check before saving (T5),
 * or say the bank has no such account (T5b).
 */
export function BankForm({
  checkLine,
  onSaved,
  endpoint = "/partner/bank",
  saveLabel = "Save account",
  note = "Changing it later needs IntelQA's approval.",
  footer,
}: {
  /** "Check this is your centre before you save." */
  checkLine: string;
  onSaved: (bankName: string) => void;
  endpoint?: string;
  saveLabel?: string;
  note?: ReactNode;
  footer?: (button: ReactNode) => ReactNode;
}) {
  const banks = useApi<Bank[]>("/partner/banks");
  const [bankCode, setBankCode] = useState("");
  const [number, setNumber] = useState("");
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const key = bankCode && number.length === 10 ? `${bankCode}:${number}` : null;
  const result = lookup && lookup.key === key ? lookup : null;
  const checking = !!key && !result;
  const bank = banks.data?.find((b) => b.code === bankCode);

  useEffect(() => {
    if (!key) return;
    let live = true;
    const t = setTimeout(async () => {
      try {
        const r = await api<{ accountName: string }>("/partner/bank/resolve", { method: "POST", body: { bankCode, accountNumber: number } });
        if (live) setLookup({ key, name: r.accountName });
      } catch (e) {
        if (!live) return;
        const err = e as ApiError;
        setLookup({ key, error: err.status === 404 || err.status === 422 ? `${bank?.name ?? "That bank"} has no account with this number` : err.message });
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [key, bankCode, number, bank?.name]);

  const save = async () => {
    if (!result?.name) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api(endpoint, { method: "POST", body: { bankCode, accountNumber: number, accountName: result.name } });
      onSaved(bank?.name ?? "your bank");
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const notFound = result?.error && /no account/.test(result.error);
  const button = (
    <Button full disabled={!result?.name} loading={saving} working="Saving" onClick={save}>
      {saveLabel}
    </Button>
  );

  return (
    <>
      <div className="flex flex-col gap-5">
        {banks.error && !banks.data ? (
          <Banner tone="bad" icon="report" title="We couldn't load the list of banks" action={<Button size="sm" kind="secondary" onClick={banks.reload}>Try again</Button>}>
            {banks.error.message}
          </Banner>
        ) : (
          <Select
            label="Bank"
            value={bankCode}
            onChange={(v) => {
              setBankCode(v);
              setSaveError(null);
            }}
            placeholder={banks.loading && !banks.data ? "Loading banks" : "Pick your bank"}
            options={(banks.data ?? []).map((b) => ({ value: b.code, label: b.name }))}
          />
        )}
        <Field
          label="Account number"
          inputMode="numeric"
          autoComplete="off"
          placeholder="10 digits"
          value={number}
          onChange={(e) => {
            setNumber(e.target.value.replace(/\D/g, "").slice(0, 10));
            setSaveError(null);
          }}
          error={notFound ? result?.error : undefined}
        />
        {checking && (
          <div className="flex items-center gap-3 rounded-[16px] bg-raised px-5 py-4 text-[16px] font-bold" role="status">
            <span className="text-ink3"><Spinner size={22} /></span>
            Looking up the account name
          </div>
        )}
        {result?.name && (
          <div className="flex items-start gap-3 rounded-[16px] bg-ok-tint px-5 py-4" role="status">
            <span className="mt-0.5 text-ok-text"><Icon name="check" size={20} weight={2.4} /></span>
            <span className="flex flex-col gap-1">
              <strong className="text-[16px] font-bold text-ok-text uppercase">{result.name}</strong>
              <span className="text-[14px] text-ink">{checkLine}</span>
            </span>
          </div>
        )}
        {result?.error && !notFound && <Banner tone="bad" icon="report">{result.error}</Banner>}
        {notFound ? <p className="text-[14px] text-ink3">Check the number, or pick another bank.</p> : note ? <p className="text-[14px] text-ink3">{note}</p> : null}
        {saveError && <Banner tone="bad" icon="report">{saveError}</Banner>}
      </div>
      {footer ? footer(button) : <div className="mt-auto pt-8">{button}</div>}
    </>
  );
}
