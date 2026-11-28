import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("public storefront final UI wiring", () => {
  const html = readFileSync(
    resolve(process.cwd(), "client/index.html"),
    "utf8"
  );

  it("contains accessible product details and availability handling", () => {
    expect(html).toContain('id="qa-product-detail-and-config-final"');
    expect(html).toContain("data-product-id");
    expect(html).toContain("detailAdd");
    expect(html).toContain("Currently unavailable");
    expect(html).toContain("متوفر الآن");
  });

  it("keeps quick actions in normal flow and hides them while scrolling down", () => {
    expect(html).toContain('id="qa-final-ui-fixes"');
    expect(html).toContain("quick-actions.is-hidden");
    expect(html).toContain("requestAnimationFrame(sync)");
  });

  it("uses saved site configuration for footer data and removes absent social links", () => {
    expect(html).toContain("albaranda:config-ready");
    expect(html).toContain("Opening hours");
    expect(html).toContain("instagram_url");
    expect(html).toContain("a.hidden = true");
  });
});
