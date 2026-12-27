import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Contact } from "@/features/landing/components/sections/Contact";
import { Download } from "@/features/landing/components/sections/Download";
import { Footer } from "@/features/landing/components/sections/Footer";
import { Nav } from "@/features/landing/components/sections/Nav";
import { Roles } from "@/features/landing/components/sections/Roles";

describe("Landing page header, contact, footer & APK download", () => {
  it("does not render Admin login button in header Nav and shows WhatsApp link", () => {
    render(<Nav theme="light" onToggleTheme={() => undefined} />);
    const header = screen.getByRole("banner");
    expect(within(header).queryByText(/Admin login/i)).not.toBeInTheDocument();
    expect(within(header).getByText("Get the app")).toBeInTheDocument();
    const waLink = within(header).getByRole("link", {
      name: /WhatsApp/i,
    });
    expect(waLink).toHaveAttribute("href", "https://wa.me/919173074442");
  });

  it("renders all 3 phone numbers in Contact section and Footer without Admin login", () => {
    render(
      <>
        <Download />
        <Contact />
        <Footer />
      </>
    );

    expect(screen.queryByText(/Admin login/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/support@availrent\.in/i)).not.toBeInTheDocument();
    const phones = ["6351098513", "9173074442", "8849904334"];
    for (const phone of phones) {
      const matches = screen.getAllByText(new RegExp(phone));
      expect(matches.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("links Android APK download to ./app-release.apk", () => {
    render(<Download />);
    const downloadLink = screen.getByRole("link", {
      name: /Download Android APK/i,
    });
    expect(downloadLink).toHaveAttribute("href", "./app-release.apk");
    expect(downloadLink).toHaveAttribute("download", "app-release.apk");
  });

  it("renders only Owners and Tenants tabs in Who it's for section", () => {
    render(<Roles />);
    expect(screen.getByRole("tab", { name: "Owners" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Tenants" })).toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: /Super admin/i })
    ).not.toBeInTheDocument();
  });
});
