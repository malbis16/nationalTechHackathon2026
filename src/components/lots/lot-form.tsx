"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { getServices } from "@/features/app-services";
import { lotInputSchema } from "@/features/lots/lot.schema";
import { useI18n } from "@/lib/i18n/client";
import { ErrorBanner } from "@/components/ui/async-state";
import { Button } from "@/components/ui/button";
import { controlClasses, describedBy, Field } from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";
import {
  EXPIRY_DATE_TYPES,
  LOT_CATEGORIES,
  LOT_CONDITIONS,
  LOT_TYPES,
  SEPARATION_TYPES,
  ZONES,
  type DataSource,
  type ExpiryDateType,
  type Lot,
  type LotInput,
} from "@/types";

/** Raw form state: strings as typed, validated with Zod only on submit. */
type Values = {
  type: string;
  category: string;
  quantity: string;
  condition: string;
  separation: string;
  expiryDateType: ExpiryDateType;
  expiryDate: string;
  reportedContamination: boolean;
  zone: string;
  address: string;
  description: string;
};

type FieldName = keyof Values;
type FieldErrors = Partial<Record<FieldName, true>>;

const EMPTY: Values = {
  type: "",
  category: "",
  quantity: "",
  condition: "",
  separation: "",
  expiryDateType: "none",
  expiryDate: "",
  reportedContamination: false,
  zone: "",
  address: "",
  description: "",
};

export function valuesFromLot(lot: Pick<Lot, keyof LotInput>): Values {
  return {
    type: lot.type,
    category: lot.category,
    quantity: String(lot.quantity),
    condition: lot.condition,
    separation: lot.separation,
    expiryDateType: lot.expiryDateType ?? "none",
    expiryDate: lot.expiryDate ?? "",
    reportedContamination: lot.reportedContamination,
    zone: lot.location.zone,
    address: lot.location.address,
    description: lot.description ?? "",
  };
}

function toInput(v: Values): LotInput {
  const noDate = v.expiryDateType === "none";
  // Enum fields hold "" until chosen; Zod rejects them, which drives the field errors.
  return {
    type: v.type,
    category: v.category,
    quantity: v.quantity.trim() === "" ? Number.NaN : Number(v.quantity),
    unit: "kg",
    condition: v.condition,
    separation: v.separation,
    expiryDate: noDate ? null : v.expiryDate || null,
    expiryDateType: v.expiryDateType,
    reportedContamination: v.reportedContamination,
    description: v.description,
    location: { zone: v.zone, address: v.address },
  } as LotInput;
}

function validate(v: Values): FieldErrors {
  const result = lotInputSchema.safeParse(toInput(v));
  if (result.success) return {};
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const [first, second] = issue.path;
    const name = (first === "location" ? second : first) as FieldName;
    if (name in EMPTY) errors[name] = true;
  }
  return errors;
}

type Props =
  | { mode: "create"; source?: DataSource; initial?: Partial<Values> }
  | { mode: "edit"; lot: Lot };

export function LotForm(props: Props) {
  const { locale, t } = useI18n();
  const f = t.lots.form;
  const router = useRouter();
  const [values, setValues] = useState<Values>(
    props.mode === "edit" ? valuesFromLot(props.lot) : { ...EMPTY, ...props.initial },
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends FieldName>(name: K, value: Values[K]) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const errorOf = (name: FieldName) =>
    errors[name] ? f.fieldErrors[name as keyof typeof f.fieldErrors] : undefined;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    const fieldErrors = validate(values);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      // Focus the first invalid field in form order (attributes are not rendered yet).
      const first = (Object.keys(EMPTY) as FieldName[]).find((name) => fieldErrors[name]);
      if (first) document.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const { lots } = getServices();
      const lot =
        props.mode === "edit"
          ? await lots.updateLot(props.lot.id, toInput(values))
          : await lots.registerLot(toInput(values), props.source ?? "manual");
      router.push(`/${locale}/lots/${lot.id}`);
    } catch (error) {
      setSubmitError(error);
      setSaving(false);
    }
  }

  const control = (name: FieldName, hint?: string) => ({
    id: name,
    name,
    className: controlClasses(Boolean(errors[name])),
    ...describedBy(name, { error: errorOf(name), hint }),
  });

  const showEditWarning = props.mode === "edit" && props.lot.status !== "draft";
  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {showEditWarning && (
        <p className="flex items-start gap-2 rounded-lg border-l-2 border-accent bg-accent-soft px-4 py-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
          {f.editWarning}
        </p>
      )}

      <Section title={f.sections.material}>
        <fieldset className="sm:col-span-2" aria-describedby={errors.type ? "type-error" : undefined}>
          <legend className="mb-1.5 text-sm font-medium">{f.type}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {LOT_TYPES.map((type) => (
              <label
                key={type}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-xl border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-600",
                  values.type === type ? "border-brand-600 bg-brand-50" : "border-border hover:bg-canvas",
                  errors.type && "border-accent",
                )}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="radio"
                    name="type"
                    value={type}
                    checked={values.type === type}
                    onChange={() => set("type", type)}
                    className="accent-brand-600"
                    data-invalid={errors.type ? true : undefined}
                  />
                  {t.domain.lotType[type]}
                </span>
                <span className="pl-6 text-xs text-muted">{f.typeHint[type]}</span>
              </label>
            ))}
          </div>
          {errors.type && (
            <p id="type-error" className="mt-1.5 text-xs font-medium">
              {f.fieldErrors.type}
            </p>
          )}
        </fieldset>

        <Field id="category" label={f.category} error={errorOf("category")}>
          <select {...control("category")} value={values.category} onChange={(e) => set("category", e.target.value)}>
            <option value="">{f.select}</option>
            {LOT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t.domain.category[c]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="quantity" label={f.quantity} error={errorOf("quantity")}>
          <input
            {...control("quantity")}
            type="number"
            inputMode="decimal"
            min={0}
            step="0.1"
            value={values.quantity}
            onChange={(e) => set("quantity", e.target.value)}
          />
        </Field>

        <Field id="separation" label={f.separation} error={errorOf("separation")}>
          <select {...control("separation")} value={values.separation} onChange={(e) => set("separation", e.target.value)}>
            <option value="">{f.select}</option>
            {SEPARATION_TYPES.map((s) => (
              <option key={s} value={s}>
                {t.domain.separation[s]}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex items-start gap-3 rounded-lg border border-border px-3 py-2.5">
          <input
            id="reportedContamination"
            type="checkbox"
            checked={values.reportedContamination}
            onChange={(e) => set("reportedContamination", e.target.checked)}
            aria-describedby="reportedContamination-hint"
            className="mt-0.5 size-4 accent-brand-600"
          />
          <div>
            <label htmlFor="reportedContamination" className="text-sm font-medium">
              {f.reportedContamination}
            </label>
            <p id="reportedContamination-hint" className="text-xs text-muted">
              {f.reportedContaminationHint}
            </p>
          </div>
        </div>
      </Section>

      <Section title={f.sections.dates}>
        <Field id="condition" label={f.condition} hint={f.conditionHint} error={errorOf("condition")} className="sm:col-span-2">
          <select
            {...control("condition", f.conditionHint)}
            value={values.condition}
            onChange={(e) => set("condition", e.target.value)}
          >
            <option value="">{f.select}</option>
            {LOT_CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {t.domain.condition[c]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="expiryDateType" label={f.expiryDateType} hint={f.expiryDateTypeHint}>
          <select
            {...control("expiryDateType", f.expiryDateTypeHint)}
            value={values.expiryDateType}
            onChange={(e) => {
              const next = e.target.value as ExpiryDateType;
              set("expiryDateType", next);
              if (next === "none") set("expiryDate", "");
            }}
          >
            {EXPIRY_DATE_TYPES.map((d) => (
              <option key={d} value={d}>
                {t.domain.expiryDateType[d]}
              </option>
            ))}
          </select>
        </Field>

        <Field id="expiryDate" label={f.expiryDate} error={errorOf("expiryDate")}>
          <input
            {...control("expiryDate")}
            type="date"
            disabled={values.expiryDateType === "none"}
            value={values.expiryDate}
            onChange={(e) => set("expiryDate", e.target.value)}
          />
        </Field>
      </Section>

      <Section title={f.sections.location}>
        <Field id="zone" label={f.zone} error={errorOf("zone")}>
          <select {...control("zone")} value={values.zone} onChange={(e) => set("zone", e.target.value)}>
            <option value="">{f.select}</option>
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {t.domain.zone[z]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="address" label={f.address} error={errorOf("address")}>
          <input
            {...control("address")}
            placeholder={f.addressPlaceholder}
            maxLength={200}
            value={values.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </Field>
      </Section>

      <Section title={f.sections.notes}>
        <Field id="description" label={f.description} error={errorOf("description")} className="sm:col-span-2">
          <textarea
            {...control("description")}
            rows={4}
            maxLength={2000}
            placeholder={f.descriptionPlaceholder}
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </Field>
      </Section>

      {hasErrors && (
        <p role="alert" className="text-sm font-medium">
          {f.invalid}
        </p>
      )}
      {submitError !== null && <ErrorBanner error={submitError} />}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={() => router.back()} disabled={saving}>
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? f.saving : props.mode === "edit" ? f.submitEdit : f.submitNew}
        </Button>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="mb-4 text-sm font-semibold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}
