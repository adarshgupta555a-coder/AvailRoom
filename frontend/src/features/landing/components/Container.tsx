import type { ReactNode } from "react";
import styles from "./landing.module.css";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${styles.container} ${className}`}>{children}</div>;
}

export function SectionHead({
  eyebrow,
  title,
  subtitle,
  align = "center",
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle?: ReactNode;
  align?: "center" | "left";
}) {
  return (
    <div className={`${styles.sectionHead} ${align === "left" ? styles.sectionHeadLeft : ""}`}>
      <span className={styles.eyebrow} data-reveal="up">
        {eyebrow}
      </span>
      <h2 data-reveal="up" style={{ ["--i" as string]: 1 }}>
        {title}
      </h2>
      {subtitle && (
        <p data-reveal="up" style={{ ["--i" as string]: 2 }}>
          {subtitle}
        </p>
      )}
    </div>
  );
}
