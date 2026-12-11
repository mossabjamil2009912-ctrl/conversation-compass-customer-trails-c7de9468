import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { HtmlZoomView } from "@/components/HtmlZoomView";
import { clampZoom } from "@/lib/use-pinch-zoom";

describe("HtmlZoomView", () => {
  it("clamps zoom within 0.3 to 5 bounds", () => {
    expect(clampZoom(0.1, 0.3, 5)).toBe(0.3);
    expect(clampZoom(1.5, 0.3, 5)).toBe(1.5);
    expect(clampZoom(9, 0.3, 5)).toBe(5);
  });

  it("zooms in, zooms out, and resets to 100% via toolbar controls", () => {
    render(<HtmlZoomView title="دراسة الجدوى الاقتصادية" html="<html><body><div class='page'>تقرير</div></body></html>" />);
    const iframe = screen.getByTitle("دراسة الجدوى الاقتصادية");
    expect(iframe.getAttribute("srcdoc")).toContain("تقرير");
    const resetBtn = screen.getByLabelText("إعادة ضبط التكبير");
    expect(resetBtn.textContent).toBe("100%");

    fireEvent.click(screen.getByLabelText("تكبير"));
    expect(resetBtn.textContent).toBe("125%");

    fireEvent.click(screen.getByLabelText("تصغير"));
    expect(resetBtn.textContent).toBe("100%");

    fireEvent.click(screen.getByLabelText("تكبير"));
    fireEvent.click(screen.getByLabelText("تكبير"));
    expect(resetBtn.textContent).toBe("156%");

    fireEvent.click(resetBtn);
    expect(resetBtn.textContent).toBe("100%");
  });
});