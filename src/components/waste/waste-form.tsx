"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Check, ShieldAlert } from "lucide-react";
import { getServices } from "@/features/app-services";
import { handlingNotesFor, subtypesOf, WASTE_CATALOG } from "@/features/waste/catalog";
import { wasteItemInputSchema } from "@/features/waste/waste-item.schema";
import { useI18n } from "@/lib/i18n/client";
import { interpolate } from "@/lib/i18n/format";
import { setFlash } from "@/lib/flash";
import { cn } from "@/lib/utils/cn";
import { ErrorBanner } from "@/components/ui/async-state";
import { Button } from "@/components/ui/button";
import { controlClasses, describedBy, Field } from "@/components/ui/field";
import {
  DELIVERY_MODES,
  NEIGHBORHOODS,
  QUANTITY_UNITS,
  WASTE_CATEGORIES,
  WASTE_CONDITIONS,
  type Neighborhood,
  type WasteCategory,
  type WasteCondition,
  type WasteItem,
  type WasteItemInput,
  type WasteSubtype,
} from "@/types";
import { PhotoInput } from "./photo-input";
import { CATEGORY_ICONS } from "./waste-labels";

/** Raw form state: strings as typed, validated with Zod only on submit. */
type Values = Record<
  | "category"
  | "subtype"
  | "name"
  | "quantity"
  | "unit"
  | "condition"
  | "neighborhood"
  | "preferredMode"
  | "imageUrl"
  | "description",
  string
>;
type FieldName = keyof Values;
type FieldErrors = Partial<Record<FieldName, true>>;

/** Also the focus order for the first invalid field. */
const FIELD_ORDER: FieldName[] = [
  "category",
  "subtype",
  "name",
  "quantity",
  "unit",
  "condition",
  "neighborhood",
  "preferredMode",
  "imageUrl",
  "description",
];

const emptyValues = (neighborhood: string, preferredMode = ""): Values => ({
  category: "",
  subtype: "",
  name: "",
  quantity: "1",
  unit: "unit",
  condition: "",
  neighborhood,
  preferredMode,
  imageUrl: "",
  description: "",
});

const valuesOf = (item: WasteItem): Values => ({
  category: item.category,
  subtype: item.subtype,
  name: item.name,
  quantity: String(item.quantity),
  unit: item.unit,
  condition: item.condition,
  neighborhood: item.neighborhood,
  preferredMode: item.preferredMode,
  imageUrl: item.imageUrl ?? "",
  description: item.description ?? "",
});

function toInput(v: Values): WasteItemInput {
  // Enum fields hold "" until chosen; Zod rejects them, which drives the field errors.
  return {
    ...v,
    quantity: v.quantity.trim() === "" ? Number.NaN : Number(v.quantity),
    description: v.description,
    imageUrl: v.imageUrl,
  } as WasteItemInput;
}

function validate(v: Values): FieldErrors {
  const result = wasteItemInputSchema.safeParse(toInput(v));
  if (result.success) return {};
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const name = issue.path[0] as FieldName;
    if (FIELD_ORDER.includes(name)) errors[name] = true;
  }
  return errors;
}

/** "Swollen or leaking" applies to batteries, alone or inside a device. */
const conditionsFor = (category: string): readonly WasteCondition[] =>
  category === "special" ? WASTE_CONDITIONS.filter((c) => c !== "swollen_or_leaking") : WASTE_CONDITIONS;

type Props =
  | { mode: "create"; userId: string; householdNeighborhood: Neighborhood }
  | { mode: "edit"; item: WasteItem };

export function WasteForm(props: Props) {
  const { locale, t } = useI18n();
  const f = t.waste.form;
  const router = useRouter();
  const initial = props.mode === "edit" ? valuesOf(props.item) : emptyValues(props.householdNeighborhood);
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [savedName, setSavedName] = useState<string | null>(null);

  const update = (changes: Partial<Values>) => {
    setValues((prev) => ({ ...prev, ...changes }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const name of Object.keys(changes) as FieldName[]) delete next[name];
      return next;
    });
  };

  /** The name was filled in from the subtype and not changed: keep following the subtype. */
  const autoNamed = (v: Values) => !v.name || (v.subtype !== "" && v.name === t.domain.subtype[v.subtype as WasteSubtype]);

  function chooseCategory(category: WasteCategory) {
    const keepSubtype = values.subtype !== "" && WASTE_CATALOG[values.subtype as WasteSubtype].category === category;
    update({
      category,
      ...(!keepSubtype && { subtype: "", ...(autoNamed(values) && { name: "" }) }),
      ...(!conditionsFor(category).includes(values.condition as WasteCondition) && { condition: "" }),
    });
  }

  function chooseSubtype(subtype: string) {
    if (!subtype) return update({ subtype });
    const info = WASTE_CATALOG[subtype as WasteSubtype];
    update({
      subtype,
      unit: info.defaultUnit,
      ...(autoNamed(values) && { name: t.domain.subtype[subtype as WasteSubtype] }),
    });
  }

  const errorOf = (name: FieldName) => (errors[name] ? f.fieldErrors[name as keyof typeof f.fieldErrors] : undefined);
  const control = (name: FieldName, hint?: string) => ({
    id: name,
    name,
    className: controlClasses(Boolean(errors[name])),
    ...describedBy(name, { error: errorOf(name), hint }),
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const another = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another";
    setSubmitError(null);
    setSavedName(null);
    const fieldErrors = validate(values);
    setErrors(fieldErrors);
    const firstInvalid = FIELD_ORDER.find((name) => fieldErrors[name]);
    if (firstInvalid) {
      document.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const { waste } = getServices();
      if (props.mode === "edit") {
        await waste.updateWasteItem(props.item.id, toInput(values));
        setFlash(t.waste.updated);
        setSaving(false);
        router.push(`/${locale}/waste`);
        return;
      }
      const item = await waste.registerWasteItem(props.userId, toInput(values));
      // Ready for the next item: where and how it is handed over usually stay the same.
      // Also needed when leaving: Next keeps this page mounted (hidden) for the next visit.
      setValues(emptyValues(values.neighborhood, values.preferredMode));
      setSaving(false);
      if (!another) {
        setFlash(t.waste.saved);
        router.push(`/${locale}/waste`);
        return;
      }
      setSavedName(item.name);
      window.scrollTo({ top: 0, behavior: "smooth" });
      document.querySelector<HTMLElement>('[name="category"]')?.focus({ preventScroll: true });
    } catch (error) {
      setSubmitError(error);
      setSaving(false);
    }
  }

  const subtype = values.subtype as WasteSubtype | "";
  const notes = subtype
    ? handlingNotesFor({ subtype, condition: (values.condition || "unknown") as WasteCondition })
    : [];
  const hasErrors = Object.values(errors).some(Boolean);
  const unitStep = values.unit === "kg" || values.unit === "liter" ? "0.1" : "1";

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {savedName && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">
          <Check className="size-4 shrink-0" aria-hidden />
          {interpolate(f.savedAnother, { name: savedName })}
        </p>
      )}

      <Section title={f.sections.what}>
        <RadioCards
          name="category"
          legend={f.category}
          error={errorOf("category")}
          value={values.category}
          onChange={(v) => chooseCategory(v as WasteCategory)}
          options={WASTE_CATEGORIES.map((c) => ({
            value: c,
            label: t.domain.category[c],
            hint: f.categoryHint[c],
            icon: CATEGORY_ICONS[c],
          }))}
          columns="sm:grid-cols-3"
        />

        <Field id="subtype" label={f.subtype} error={errorOf("subtype")}>
          <select
            {...control("subtype")}
            value={values.subtype}
            disabled={!values.category}
            onChange={(e) => chooseSubtype(e.target.value)}
          >
            <option value="">{values.category ? f.select : f.subtypeFirst}</option>
            {values.category &&
              subtypesOf(values.category as WasteCategory).map((s) => (
                <option key={s} value={s}>
                  {t.domain.subtype[s]}
                </option>
              ))}
          </select>
        </Field>

        <Field id="name" label={f.name} hint={f.nameHint} error={errorOf("name")}>
          <input
            {...control("name", f.nameHint)}
            maxLength={80}
            placeholder={f.namePlaceholder}
            value={values.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </Field>

        <Field id="quantity" label={f.quantity} error={errorOf("quantity")}>
          <input
            {...control("quantity")}
            type="number"
            inputMode="decimal"
            min={0}
            step={unitStep}
            value={values.quantity}
            onChange={(e) => update({ quantity: e.target.value })}
          />
        </Field>

        <Field id="unit" label={f.unit} error={errorOf("unit")}>
          <select {...control("unit")} value={values.unit} onChange={(e) => update({ unit: e.target.value })}>
            {QUANTITY_UNITS.map((u) => (
              <option key={u} value={u}>
                {t.domain.unit[u]}
              </option>
            ))}
          </select>
        </Field>
      </Section>

      <Section title={f.sections.state}>
        <RadioCards
          name="condition"
          legend={f.condition}
          hint={f.conditionHint}
          error={errorOf("condition")}
          value={values.condition}
          onChange={(v) => update({ condition: v })}
          options={conditionsFor(values.category).map((c) => ({
            value: c,
            label: t.domain.condition[c],
            warning: c === "swollen_or_leaking",
          }))}
          columns="grid-cols-2 sm:grid-cols-4"
        />

        {notes.length > 0 && (
          <div aria-live="polite" className="rounded-xl border border-border bg-canvas px-4 py-3 sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium">{f.safetyTitle}</p>
            <ul className="flex flex-col gap-1.5 text-sm">
              {notes.map((note) => (
                <li
                  key={note}
                  className={cn("flex items-start gap-2", note === "hazardous_condition" && "font-medium")}
                >
                  <ShieldAlert
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      note === "hazardous_condition" ? "text-accent" : "text-brand-600",
                    )}
                    aria-hidden
                  />
                  {t.handling[note]}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      <Section title={f.sections.delivery}>
        <Field
          id="neighborhood"
          label={f.neighborhood}
          hint={f.neighborhoodHint}
          error={errorOf("neighborhood")}
          className="sm:col-span-2"
        >
          <select
            {...control("neighborhood", f.neighborhoodHint)}
            value={values.neighborhood}
            onChange={(e) => update({ neighborhood: e.target.value })}
          >
            <option value="">{f.select}</option>
            {NEIGHBORHOODS.map((n) => (
              <option key={n} value={n}>
                {t.domain.neighborhood[n]}
              </option>
            ))}
          </select>
        </Field>

        <RadioCards
          name="preferredMode"
          legend={f.preferredMode}
          hint={f.modeNote}
          error={errorOf("preferredMode")}
          value={values.preferredMode}
          onChange={(v) => update({ preferredMode: v })}
          options={DELIVERY_MODES.map((m) => ({ value: m, label: t.domain.deliveryMode[m], hint: f.modeHint[m] }))}
          columns="sm:grid-cols-2"
        />
      </Section>

      <Section title={f.sections.details}>
        <div className="sm:col-span-2">
          <PhotoInput
            value={values.imageUrl}
            onChange={(imageUrl) => update({ imageUrl })}
            alt={interpolate(t.waste.photoAlt, { name: values.name })}
          />
        </div>
        <Field id="description" label={f.description} error={errorOf("description")} className="sm:col-span-2">
          <textarea
            {...control("description")}
            rows={3}
            maxLength={500}
            placeholder={f.descriptionPlaceholder}
            value={values.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </Field>
      </Section>

      {hasErrors && (
        <p role="alert" className="text-sm font-medium">
          {f.invalid}
        </p>
      )}
      {submitError !== null && <ErrorBanner error={submitError} />}

      {/* Primary first in the DOM: pressing Enter in a field submits with the first submit button. */}
      <div className="flex flex-col gap-3 sm:flex-row-reverse sm:justify-start">
        <Button type="submit" value="done" disabled={saving}>
          {saving ? f.saving : f.save}
        </Button>
        {props.mode === "create" && (
          <Button type="submit" variant="secondary" value="another" disabled={saving}>
            {f.saveAndNew}
          </Button>
        )}
        <Button variant="secondary" onClick={() => router.back()} disabled={saving}>
          {t.common.cancel}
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

type RadioOption = {
  value: string;
  label: string;
  hint?: string;
  icon?: typeof ShieldAlert;
  warning?: boolean;
};

/** Visible choices instead of a dropdown: fewer taps and every option readable at once. */
function RadioCards({
  name,
  legend,
  hint,
  error,
  value,
  onChange,
  options,
  columns,
}: {
  name: FieldName;
  legend: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioOption[];
  columns: string;
}) {
  const describedById = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  return (
    <fieldset className="sm:col-span-2" aria-describedby={describedById}>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className={cn("grid gap-2", columns)}>
        {options.map(({ value: option, label, hint: optionHint, icon: Icon, warning }) => (
          <label
            key={option}
            className={cn(
              "flex cursor-pointer flex-col gap-1 rounded-xl border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-600",
              value === option
                ? warning
                  ? "border-accent bg-accent-soft"
                  : "border-brand-600 bg-brand-50"
                : "border-border hover:bg-canvas",
              error && "border-accent",
            )}
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <input
                type="radio"
                name={name}
                value={option}
                checked={value === option}
                onChange={() => onChange(option)}
                className="accent-brand-600"
              />
              {Icon && <Icon className="size-4 text-brand-700" aria-hidden />}
              {label}
            </span>
            {optionHint && <span className="pl-6 text-xs text-muted">{optionHint}</span>}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 text-xs font-medium">
          <span className="mr-1 inline-block size-1.5 rounded-full bg-accent align-middle" aria-hidden />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${name}-hint`} className="mt-1.5 text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </fieldset>
  );
}
