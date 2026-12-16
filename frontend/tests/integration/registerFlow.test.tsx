import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RegisterForm } from "@/features/auth/components/RegisterForm";
import { authService } from "@/features/auth/services/authService";

vi.mock("@/features/auth/services/authService", () => ({
  authService: {
    register: vi.fn(),
    logout: vi.fn(),
    login: vi.fn(),
    me: vi.fn(),
  },
}));

describe("RegisterForm integration", () => {
  it("registers an OWNER account and immediately clears the OWNER cookie via logout", async () => {
    const user = userEvent.setup();
    vi.mocked(authService.register).mockResolvedValue({
      user: {
        id: "owner-1",
        name: "Ramesh Patel",
        email: "ramesh@example.com",
        mobile_no: "+919876543210",
        role: "OWNER",
        createdAt: "2026-12-16T00:00:00.000Z",
      },
      token: "owner-jwt",
      permissions: ["property.read"],
    });
    vi.mocked(authService.logout).mockResolvedValue(undefined);

    render(<RegisterForm />);

    await user.type(screen.getByLabelText(/full name/i), "Ramesh Patel");
    await user.type(screen.getByLabelText(/mobile number/i), "+919876543210");
    await user.type(screen.getByLabelText(/email/i), "Ramesh@Example.com");
    await user.type(screen.getByLabelText(/^password/i), "OwnerPass123!");
    await user.click(
      screen.getByRole("button", { name: /create owner account/i })
    );

    await waitFor(() => {
      expect(authService.register).toHaveBeenCalledWith({
        name: "Ramesh Patel",
        mobile_no: "+919876543210",
        email: "ramesh@example.com",
        password: "OwnerPass123!",
      });
      expect(authService.logout).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/owner account created for/i)
      ).toBeInTheDocument();
    });
  });
});
