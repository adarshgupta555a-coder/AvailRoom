import { Container } from "../Container";
import { CONTACT_PHONES } from "../../data";
import shared from "../landing.module.css";
import styles from "./Contact.module.css";

export function Contact() {
  return (
    <section
      id="contact"
      className={`${shared.section} ${styles.contact}`}
      aria-labelledby="contact-title"
    >
      <Container>
        <div className={styles.header} data-reveal="up">
          <span className={shared.eyebrow}>Contact us</span>
          <h2 id="contact-title" className={styles.title}>
            Talk to the Avail Rent team
          </h2>
          <p className={styles.lead}>
            Need onboarding help, bulk tenant setup, or a live walkthrough? Call
            us directly.
          </p>
        </div>

        <div className={styles.grid} data-reveal="up">
          {CONTACT_PHONES.map((phone, idx) => (
            <a
              key={phone}
              href={`tel:+91${phone}`}
              className={styles.card}
              aria-label={`Call support at +91 ${phone}`}
            >
              <span className={styles.label}>Phone {idx + 1}</span>
              <span className={styles.value}>+91 {phone}</span>
              <span className={styles.hint}>Tap to call</span>
            </a>
          ))}
        </div>
      </Container>
    </section>
  );
}
