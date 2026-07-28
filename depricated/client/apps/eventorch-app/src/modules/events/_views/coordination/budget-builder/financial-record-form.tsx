"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import type { BudgetLineDto } from "../../../types/budget";
import type {
  CreateFinancialRecordPayload,
  FinancialRecordDto,
  FinancialRecordType,
  FundingSource,
} from "../../../types/financial-control";

interface FinancialRecordFormProperties {
  readonly lines: readonly BudgetLineDto[];
  readonly invoices: readonly FinancialRecordDto[];
  readonly isPending?: boolean;
  readonly onSubmit: (payload: CreateFinancialRecordPayload) => void;
}

const RECORD_TYPES: readonly FinancialRecordType[] = [
  "ESTIMATE",
  "QUOTE",
  "COMMITMENT",
  "INVOICE",
  "PAYMENT",
  "BUDGET_CHANGE",
];

export function FinancialRecordForm({
  lines,
  invoices,
  isPending = false,
  onSubmit,
}: FinancialRecordFormProperties) {
  const [recordType, setRecordType] = useState<FinancialRecordType>("ESTIMATE");
  const [budgetLineId, setBudgetLineId] = useState("");
  const [parentRecordId, setParentRecordId] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [fundingSource, setFundingSource] = useState<FundingSource>("BUDGET");

  function submit() {
    const parsed = Number(amount);
    if (!budgetLineId || !Number.isFinite(parsed)) return;
    onSubmit({
      budgetLineId,
      parentRecordId: recordType === "PAYMENT" ? parentRecordId : null,
      recordType,
      amount: parsed,
      reference: reference.trim() || null,
      effectiveDate: new Date().toISOString().slice(0, 10),
      fundingSource: recordType === "BUDGET_CHANGE" ? fundingSource : "BUDGET",
    });
    setAmount("");
    setReference("");
  }

  return (
    <div className="rounded-xl border border-rule bg-paper p-4">
      <h2 className="text-sm font-semibold text-ink">Add financial record</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <div className="space-y-1.5">
          <Label>Type</Label>
          <Select
            value={recordType}
            onValueChange={(value) =>
              setRecordType(value as FinancialRecordType)
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RECORD_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type.replaceAll("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Budget line</Label>
          <Select value={budgetLineId} onValueChange={setBudgetLineId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select allocation" />
            </SelectTrigger>
            <SelectContent>
              {lines.map((line) => (
                <SelectItem key={line.id} value={line.id}>
                  {line.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {recordType === "BUDGET_CHANGE" ? (
          <div className="space-y-1.5">
            <Label>Funded from</Label>
            <Select
              value={fundingSource}
              onValueChange={(value) =>
                setFundingSource(value as FundingSource)
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BUDGET">Budget</SelectItem>
                <SelectItem value="CONTINGENCY">Contingency</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : null}
        {recordType === "PAYMENT" ? (
          <div className="space-y-1.5">
            <Label>Invoice</Label>
            <Select value={parentRecordId} onValueChange={setParentRecordId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select invoice" />
              </SelectTrigger>
              <SelectContent>
                {invoices.map((invoice) => (
                  <SelectItem key={invoice.id} value={invoice.id}>
                    {invoice.reference ?? invoice.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor="financial-amount">Amount</Label>
          <Input
            id="financial-amount"
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="financial-reference">Reference</Label>
          <Input
            id="financial-reference"
            placeholder="PO, invoice or quote number"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          />
        </div>
      </div>
      <Button
        className="mt-4"
        disabled={
          isPending ||
          !budgetLineId ||
          !amount ||
          (recordType === "PAYMENT" && !parentRecordId)
        }
        variant="primary"
        onClick={submit}
      >
        Add record
      </Button>
    </div>
  );
}
