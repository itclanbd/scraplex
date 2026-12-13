/** Checks a plan from the admin form. */
export function planRow(b: Record<string, unknown>) {
  const name = String(b.name || "").trim(), price = Number(b.price), credits = Number(b.credits);
  const currency = String(b.currency || "").trim().toUpperCase();
  if (!name || name.length > 80) return { error: "Give the plan a name (up to 80 characters)." };
  if (b.price === "" || !(price >= 0 && price < 1e9)) return { error: "The price must be zero or more." };
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "The currency is a 3-letter code such as USD or BDT." };
  if (!Number.isInteger(credits) || credits < 1 || credits > 100_000_000) return { error: "Credits must be a whole number above zero." };
  return {
    row: {
      name, price, currency, credits,
      description: String(b.description || "").trim().slice(0, 500),
      billing_interval: b.billing_interval === "year" ? "year" : "month",
      features: (Array.isArray(b.features) ? b.features : []).map(f => String(f).trim()).filter(Boolean).slice(0, 20),
      active: !!b.active,
      sort: Math.trunc(Number(b.sort)) || 0,
    },
  };
}
