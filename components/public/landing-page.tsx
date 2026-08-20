"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  getBusinessStatus,
  getCurrentBusinessDay,
  publicBusinessInfo,
} from "@/lib/public-business-info";

import styles from "./landing-page.module.css";
import type { GalleryImage, PublicService } from "./types";

const brandImageUrl = "https://i.postimg.cc/VvQyTWZV/ld-barbearia.png";

const defaultGalleryImages: GalleryImage[] = [
  {
    src: "https://i.postimg.cc/0QnhN1Vw/corte1.webp",
    alt: "Corte realizado na LD Barbearia",
  },
  {
    src: "https://i.postimg.cc/Mpw41GgM/corte2.webp",
    alt: "Degradê realizado na LD Barbearia",
  },
  {
    src: "https://i.postimg.cc/sxRPbMYB/corte3-(1).webp",
    alt: "Corte masculino realizado na LD Barbearia",
  },
  {
    src: "https://i.postimg.cc/pXKV2pDN/corte4.png",
    alt: "Acabamento de corte realizado na LD Barbearia",
  },
  {
    src: "https://i.postimg.cc/Xv142F0y/corte5.png",
    alt: "Visual finalizado na LD Barbearia",
  },
  {
    src: "https://i.postimg.cc/HxfHmgnk/corte6.png",
    alt: "Corte com acabamento realizado na LD Barbearia",
  },
];

function formatPrice(priceCents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(priceCents / 100);
}

function formatDuration(durationMinutes: number) {
  if (durationMinutes < 60) {
    return `${durationMinutes} min`;
  }

  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;

  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

function normalizeSearchTerm(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

type LandingPageProps = {
  services: readonly PublicService[];
  galleryImages?: readonly GalleryImage[];
  bookingPath?: string;
};

type Overlay = "gallery" | "services" | null;

function useNativeDialog(dialogRef: React.RefObject<HTMLDialogElement | null>, open: boolean) {
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    }

    if (!open && dialog.open) {
      dialog.close();
    }
  }, [dialogRef, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);
}

function bookingLink(bookingPath: string, serviceId: string) {
  return `${bookingPath}?servico=${encodeURIComponent(serviceId)}`;
}

function CalendarIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <rect height="15" rx="2" width="16" x="4" y="5" />
      <path d="M8 3v4M16 3v4M4 10h16M8 14h3M8 17h6" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3.35 2" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M12 21s7-6.03 7-12a7 7 0 1 0-14 0c0 5.97 7 12 7 12Z" />
      <circle cx="12" cy="9" r="2.25" />
    </svg>
  );
}

function RouteIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="6.5" cy="6.5" r="2.25" />
      <circle cx="17.5" cy="17.5" r="2.25" />
      <path d="M6.5 8.75V11c0 1.66 1.34 3 3 3h5c1.66 0 3 1.34 3 3v-1.75" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="10.8" cy="10.8" r="5.8" />
      <path d="m15.3 15.3 4 4" />
    </svg>
  );
}

function WifiIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3.5 9.5a13 13 0 0 1 17 0M6.5 13a8.5 8.5 0 0 1 11 0M9.7 16.3a3.5 3.5 0 0 1 4.6 0" />
      <circle cx="12" cy="19" r=".65" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ChildrenIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="5.25" r="2" />
      <path d="M8.2 21v-5.2l1.5-5.05a2.4 2.4 0 0 1 4.6 0l1.5 5.05V21M8.9 11.4h6.2M12 8v5.2" />
    </svg>
  );
}

function ShirtIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="m8.25 5.4 1.25 2.1h5l1.25-2.1 4.1 2.4-2.1 4.2-2.25-1.05V20H8.5v-9.05L6.25 12l-2.1-4.2 4.1-2.4Z" />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M19.4 4.6A9.9 9.9 0 0 0 3.8 16.55L3 21l4.55-1.18a9.9 9.9 0 0 0 11.85-15.22Z" />
      <path d="M8.35 7.4c.18-.43.37-.45.62-.46h.52c.16 0 .42.06.64.54.22.5.76 1.85.82 1.98.07.13.11.29.02.47-.09.18-.14.3-.27.46-.13.15-.28.34-.4.45-.13.13-.26.27-.11.54.15.27.67 1.1 1.44 1.78.99.88 1.82 1.15 2.08 1.28.26.14.41.12.56-.07.16-.19.64-.74.81-.99.17-.25.34-.21.58-.13.24.08 1.53.72 1.79.85.26.13.43.2.49.31.06.11.06.66-.15 1.3-.2.64-1.18 1.22-1.63 1.28-.42.06-.95.19-3.22-.76-2.73-1.14-4.48-3.94-4.61-4.13-.13-.18-1.1-1.46-1.1-2.79 0-1.32.69-1.97.94-2.24Z" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M7.1 3.8 9.9 7.5 8.3 9.1c1.08 2.2 2.86 3.98 5.06 5.06l1.6-1.6 3.7 2.8-1.08 3.18c-.2.57-.74.92-1.34.87-7.1-.56-12.1-5.56-12.66-12.66-.05-.6.3-1.14.87-1.34L7.1 3.8Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <rect height="15" rx="4" width="15" x="4.5" y="4.5" />
      <circle cx="12" cy="12" r="3.35" />
      <circle cx="16.65" cy="7.45" r=".7" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M5 12h13M13 7l5 5-5 5" />
    </svg>
  );
}

function AmenityIcon({ id }: { id: string }) {
  return id === "wifi" ? <WifiIcon /> : <ChildrenIcon />;
}

/**
 * A home recebe serviços reais no servidor e mantém as interações locais
 * (busca, galeria e tabela completa) no cliente.
 */
export function LandingPage({
  services,
  galleryImages = defaultGalleryImages,
  bookingPath = "/agendar",
}: LandingPageProps) {
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  const galleryDialogRef = useRef<HTMLDialogElement>(null);
  const servicesDialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement>(null);
  const selectedImage = galleryImages[selectedImageIndex] ?? galleryImages[0];
  const query = normalizeSearchTerm(searchTerm);
  const filteredServices = useMemo(
    () =>
      services.filter((service) => {
        if (!query) {
          return true;
        }

        return normalizeSearchTerm(`${service.name} ${service.description ?? ""}`).includes(query);
      }),
    [query, services],
  );
  const businessStatus = now ? getBusinessStatus(now) : null;
  const currentBusinessDay = now ? getCurrentBusinessDay(now) : null;
  const hasAddress = publicBusinessInfo.location.addressLines.length > 0;
  const directionsUrl =
    publicBusinessInfo.location.googleMapsDirectionsUrl ?? publicBusinessInfo.location.googleMapsPlaceUrl;
  const visibleGalleryImages = galleryImages.slice(0, 4);

  useNativeDialog(galleryDialogRef, overlay === "gallery");
  useNativeDialog(servicesDialogRef, overlay === "services");

  useEffect(() => {
    function updateCurrentTime() {
      setNow(new Date());
    }

    updateCurrentTime();
    const interval = window.setInterval(updateCurrentTime, 60_000);

    return () => {
      window.clearInterval(interval);
    };
  }, []);

  function openOverlay(nextOverlay: Exclude<Overlay, null>, trigger: HTMLElement, imageIndex?: number) {
    returnFocusRef.current = trigger;

    if (typeof imageIndex === "number") {
      setSelectedImageIndex(imageIndex);
    }

    setOverlay(nextOverlay);
  }

  function restoreFocus() {
    window.setTimeout(() => {
      returnFocusRef.current?.focus();
    }, 0);
  }

  function closeOverlay() {
    setOverlay(null);
    restoreFocus();
  }

  function handleDialogCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    closeOverlay();
  }

  function handleNativeDialogClose() {
    setOverlay(null);
  }

  function closeOnBackdrop(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      closeOverlay();
    }
  }

  function showPreviousImage() {
    if (galleryImages.length < 2) {
      return;
    }

    setSelectedImageIndex((currentIndex) =>
      currentIndex === 0 ? galleryImages.length - 1 : currentIndex - 1,
    );
  }

  function showNextImage() {
    if (galleryImages.length < 2) {
      return;
    }

    setSelectedImageIndex((currentIndex) =>
      currentIndex === galleryImages.length - 1 ? 0 : currentIndex + 1,
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.pageShell}>
        <header className={styles.businessHeader}>
          <Link aria-label={`${publicBusinessInfo.name} — início`} className={styles.brand} href="/">
            <span className={styles.brandImage}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="Logo da LD Barbearia" src={brandImageUrl} />
            </span>
          </Link>

          <div className={styles.businessIdentity}>
            <h1>{publicBusinessInfo.name}</h1>
            <div className={styles.businessMeta}>
              <span className={`${styles.status} ${businessStatus ? styles[businessStatus.status] : ""}`}>
                <span aria-hidden="true" className={styles.statusDot} />
                <strong>{businessStatus?.label ?? "Horários"}</strong>
                <span>{businessStatus?.message ?? "Consulte os horários de atendimento"}</span>
              </span>
              {hasAddress ? (
                <a href="#localizacao">
                  <MapPinIcon />
                  {publicBusinessInfo.location.addressLines[0]}
                </a>
              ) : null}
            </div>
          </div>

          <Link className={styles.headerBooking} href={bookingPath}>
            Agendar
          </Link>
        </header>

        <section aria-label="Galeria de trabalhos da LD Barbearia" className={styles.gallerySection} id="galeria">
          {visibleGalleryImages.length > 0 ? (
            <div className={styles.galleryLayout}>
              {visibleGalleryImages.map((image, index) => (
                <button
                  aria-label={`Ampliar foto: ${image.alt}`}
                  className={`${styles.galleryItem} ${index === 0 ? styles.galleryPrimary : styles.gallerySecondary}`}
                  key={image.src}
                  onClick={(event) => openOverlay("gallery", event.currentTarget, index)}
                  type="button"
                >
                  {/* As imagens originais da LD continuam na composição e no lightbox. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img alt={image.alt} loading={index === 0 ? "eager" : "lazy"} src={image.src} />
                  {index === 0 ? (
                    <span className={styles.galleryPrimaryCaption}>
                      <span>LD Barbearia</span>
                      <small>Ver fotos</small>
                    </span>
                  ) : null}
                </button>
              ))}
              <button
                aria-label={`Ver todas as ${galleryImages.length} fotos da LD Barbearia`}
                className={styles.galleryMore}
                onClick={(event) => openOverlay("gallery", event.currentTarget)}
                type="button"
              >
                <span aria-hidden="true">▣</span>
                Ver fotos
              </button>
            </div>
          ) : (
            <div className={styles.galleryFallback}>A galeria de trabalhos será publicada em breve.</div>
          )}
        </section>

        <div className={styles.contentLayout}>
          <section aria-labelledby="services-title" className={styles.servicesSection} id="servicos">
            <div className={styles.servicesHeading}>
              <div>
                <p className={styles.sectionEyebrow}>Atendimento</p>
                <h2 id="services-title">Serviços</h2>
              </div>
              {services.length > 0 ? (
                <button
                  className={styles.fullMenuButton}
                  onClick={(event) => openOverlay("services", event.currentTarget)}
                  type="button"
                >
                  Ver tabela completa
                </button>
              ) : null}
            </div>

            {services.length > 0 ? (
              <>
                <label className={styles.searchField}>
                  <span className={styles.srOnly}>Pesquisar serviço</span>
                  <SearchIcon />
                  <input
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Pesquisar serviço"
                    type="search"
                    value={searchTerm}
                  />
                </label>

                {filteredServices.length > 0 ? (
                  <ul className={styles.serviceList}>
                    {filteredServices.map((service) => (
                      <li key={service.id}>
                        <div className={styles.serviceSummary}>
                          <h3>{service.name}</h3>
                          <p>
                            {formatPrice(service.priceCents)} <span aria-hidden="true">|</span> {formatDuration(service.durationMinutes)}
                          </p>
                        </div>
                        <Link aria-label={`Agendar ${service.name}`} href={bookingLink(bookingPath, service.id)}>
                          Agendar
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.emptyServices} role="status">
                    Nenhum serviço encontrado para “{searchTerm}”.
                  </p>
                )}
              </>
            ) : (
              <p className={styles.emptyServices} role="status">
                Os serviços estarão disponíveis para agendamento em instantes.
              </p>
            )}

            {publicBusinessInfo.products.sellsClothing ? (
              <section aria-labelledby="products-title" className={styles.productsNote}>
                <span className={styles.productsIcon}>
                  <ShirtIcon />
                </span>
                <div>
                  <p className={styles.sectionEyebrow}>Produtos</p>
                  <h3 id="products-title">Roupas na barbearia</h3>
                  <p>{publicBusinessInfo.products.message}</p>
                </div>
              </section>
            ) : null}
          </section>

          <aside aria-label="Informações da LD Barbearia" className={styles.sideRail} id="localizacao">
            <div className={styles.infoCard}>
              <Link className={styles.bookingCta} href={bookingPath}>
                <CalendarIcon />
                <span>Agendar atendimento</span>
              </Link>

              <section className={styles.infoSection}>
                {publicBusinessInfo.location.googleMapsEmbedUrl ? (
                  <div className={styles.mapFrame}>
                    <iframe
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      src={publicBusinessInfo.location.googleMapsEmbedUrl}
                      title="Mapa da localização da LD Barbearia"
                    />
                  </div>
                ) : (
                  <div className={styles.mapPlaceholder} role="img" aria-label="Mapa da LD Barbearia em configuração">
                    <MapPinIcon />
                    <span>Mapa em configuração</span>
                  </div>
                )}

                {hasAddress ? (
                  <address className={styles.address}>
                    <MapPinIcon />
                    <span>
                      {publicBusinessInfo.location.addressLines.map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                    </span>
                  </address>
                ) : null}

                {directionsUrl || publicBusinessInfo.location.googleMapsPlaceUrl ? (
                  <div className={styles.mapActions}>
                    {publicBusinessInfo.location.googleMapsPlaceUrl ? (
                      <a href={publicBusinessInfo.location.googleMapsPlaceUrl}>Abrir no Maps ↗</a>
                    ) : null}
                    {directionsUrl ? (
                      <a className={styles.directionsLink} href={directionsUrl}>
                        <RouteIcon />
                        Como chegar
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </section>

              <div className={styles.divider} />

              <section aria-labelledby="hours-title" className={styles.infoSection}>
                <div className={styles.infoTitle}>
                  <ClockIcon />
                  <h2 id="hours-title">Horários</h2>
                </div>
                <dl className={styles.hoursList}>
                  {publicBusinessInfo.openingHours.map((schedule) => {
                    const active = currentBusinessDay?.weekday === schedule.weekday;

                    return (
                      <div className={active ? styles.currentDay : undefined} key={schedule.weekday}>
                        <dt>
                          <span aria-hidden="true" className={styles.dayMarker} />
                          {schedule.day}
                        </dt>
                        <dd>{schedule.periods.join(" · ")}</dd>
                      </div>
                    );
                  })}
                </dl>
              </section>

              {publicBusinessInfo.amenities.length > 0 ? (
                <>
                  <div className={styles.divider} />
                  <section aria-labelledby="amenities-title" className={styles.infoSection}>
                    <h2 className={styles.compactTitle} id="amenities-title">
                      Informações
                    </h2>
                    <ul className={styles.amenitiesList}>
                      {publicBusinessInfo.amenities.map((amenity) => (
                        <li key={amenity.id}>
                          <AmenityIcon id={amenity.id} />
                          {amenity.label}
                        </li>
                      ))}
                    </ul>
                  </section>
                </>
              ) : null}

              {publicBusinessInfo.products.sellsClothing ? (
                <>
                  <div className={styles.divider} />
                  <section className={`${styles.infoSection} ${styles.productSideNote}`}>
                    <ShirtIcon />
                    <div>
                      <h2>Produtos</h2>
                      <p>{publicBusinessInfo.products.message}</p>
                    </div>
                  </section>
                </>
              ) : null}

              {publicBusinessInfo.paymentMethods.length > 0 ? (
                <>
                  <div className={styles.divider} />
                  <section aria-labelledby="payments-title" className={styles.infoSection}>
                    <h2 className={styles.compactTitle} id="payments-title">
                      Formas de pagamento
                    </h2>
                    <ul className={styles.paymentList}>
                      {publicBusinessInfo.paymentMethods.map((paymentMethod) => (
                        <li key={paymentMethod}>{paymentMethod}</li>
                      ))}
                    </ul>
                  </section>
                </>
              ) : null}

              <div className={styles.divider} />

              <section aria-label="Contatos" className={styles.contactList}>
                <a href={publicBusinessInfo.contact.whatsappUrl}>
                  <WhatsappIcon />
                  <span>{publicBusinessInfo.contact.displayPhone}</span>
                </a>
                <a href={publicBusinessInfo.contact.phoneUrl}>
                  <PhoneIcon />
                  <span>{publicBusinessInfo.contact.displayPhone}</span>
                </a>
                <a href={publicBusinessInfo.contact.instagramUrl}>
                  <InstagramIcon />
                  <span>{publicBusinessInfo.contact.instagramHandle}</span>
                </a>
              </section>
            </div>
          </aside>
        </div>

        <footer className={styles.footer}>
          <span>© 2026 {publicBusinessInfo.name}</span>
          <a href="#servicos">Serviços</a>
          <a href="#localizacao">Localização</a>
        </footer>
      </div>

      <dialog
        aria-labelledby="gallery-dialog-title"
        className={styles.dialog}
        onCancel={handleDialogCancel}
        onClick={closeOnBackdrop}
        onClose={handleNativeDialogClose}
        ref={galleryDialogRef}
      >
        <div className={styles.galleryDialogPanel}>
          <div className={styles.dialogHeader}>
            <div>
              <p className={styles.sectionEyebrow}>Galeria LD</p>
              <h2 id="gallery-dialog-title">Cortes realizados</h2>
            </div>
            <button aria-label="Fechar galeria" autoFocus className={styles.closeButton} onClick={closeOverlay} type="button">
              ×
            </button>
          </div>

          {selectedImage ? (
            <figure className={styles.lightboxFigure}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt={selectedImage.alt} src={selectedImage.src} />
              <figcaption>
                <span>{selectedImage.alt}</span>
                <span>
                  {selectedImageIndex + 1} de {galleryImages.length}
                </span>
              </figcaption>
            </figure>
          ) : null}

          {galleryImages.length > 1 ? (
            <div className={styles.lightboxActions}>
              <button onClick={showPreviousImage} type="button">
                <span aria-hidden="true">←</span> Anterior
              </button>
              <button onClick={showNextImage} type="button">
                Próxima <span aria-hidden="true">→</span>
              </button>
            </div>
          ) : null}
        </div>
      </dialog>

      <dialog
        aria-labelledby="services-dialog-title"
        className={styles.dialog}
        onCancel={handleDialogCancel}
        onClick={closeOnBackdrop}
        onClose={handleNativeDialogClose}
        ref={servicesDialogRef}
      >
        <div className={styles.servicesDialogPanel}>
          <div className={styles.dialogHeader}>
            <div>
              <p className={styles.sectionEyebrow}>{publicBusinessInfo.name}</p>
              <h2 id="services-dialog-title">Tabela completa de serviços</h2>
            </div>
            <button aria-label="Fechar tabela de serviços" autoFocus className={styles.closeButton} onClick={closeOverlay} type="button">
              ×
            </button>
          </div>

          {services.length > 0 ? (
            <ul className={styles.modalServiceList}>
              {services.map((service) => (
                <li key={service.id}>
                  <div>
                    <h3>{service.name}</h3>
                    {service.description ? <p>{service.description}</p> : null}
                    <span>
                      {formatPrice(service.priceCents)} · {formatDuration(service.durationMinutes)}
                    </span>
                  </div>
                  <Link href={bookingLink(bookingPath, service.id)} onClick={closeOverlay}>
                    Agendar <ArrowIcon />
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </dialog>
    </main>
  );
}

export { defaultGalleryImages, formatDuration, formatPrice };
