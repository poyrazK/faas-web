/**
 * An approval ID in its canonical, dashed lower-case form, or undefined when
 * the value is not one. Kept apart from the readiness API module because the
 * project route's search validator runs from the main bundle.
 */
export function canonicalApprovalId(value: string): string | undefined {
  if (
    !/^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(value)
  )
    return;
  const hex = value.replaceAll('-', '').toLowerCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
