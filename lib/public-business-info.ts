/**
 * Informações públicas e verificadas da LD Barbearia.
 *
 * Este módulo pode ser usado tanto no servidor quanto no cliente. Não coloque
 * credenciais, dados de clientes ou URLs administrativas aqui.
 */

export const BUSINESS_TIME_ZONE = "America/Sao_Paulo" as const;

/** A convenção acompanha `Date#getDay`: domingo é 0 e sábado é 6. */
export type BusinessWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type PublicBusinessTimeRange = {
  opensAt: string;
  closesAt: string;
};

/**
 * `periods` mantém a representação textual consumida pela interface atual.
 * `timeRanges` é a fonte estruturada usada pelos helpers de horário abaixo.
 */
export type PublicBusinessHours = {
  weekday: BusinessWeekday;
  day: string;
  periods: readonly string[];
  timeRanges: readonly PublicBusinessTimeRange[];
};

export type PublicBusinessLocation = {
  addressLines: readonly string[];
  streetAddress: string;
  neighborhood: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  googleMapsEmbedUrl: string;
  googleMapsPlaceUrl: string;
  googleMapsDirectionsUrl: string;
};

export type PublicBusinessContact = {
  displayPhone: string;
  phoneUrl: string;
  whatsappUrl: string;
  instagramHandle: string;
  instagramUrl: string;
};

export type PublicBusinessAmenity = {
  id: "wifi" | "children";
  label: string;
};

export type PublicBusinessProducts = {
  sellsClothing: boolean;
  message: string;
};

export type PublicBusinessInfo = {
  name: string;
  timezone: typeof BUSINESS_TIME_ZONE;
  location: PublicBusinessLocation;
  contact: PublicBusinessContact;
  amenities: readonly PublicBusinessAmenity[];
  products: PublicBusinessProducts;
  /** Mantido vazio até que métodos de pagamento sejam formalmente confirmados. */
  paymentMethods: readonly string[];
  openingHours: readonly PublicBusinessHours[];
};

type WeeklyScheduleDefinition = {
  weekday: BusinessWeekday;
  day: string;
  timeRanges: readonly PublicBusinessTimeRange[];
};

const weekdayNames: Readonly<Record<BusinessWeekday, string>> = {
  0: "Domingo",
  1: "Segunda",
  2: "Terça",
  3: "Quarta",
  4: "Quinta",
  5: "Sexta",
  6: "Sábado",
};

const weekdayFromIntl: Readonly<Record<string, BusinessWeekday>> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const daytimeHours: readonly PublicBusinessTimeRange[] = [
  { opensAt: "09:00", closesAt: "12:00" },
  { opensAt: "14:00", closesAt: "19:00" },
];

const weeklySchedule: readonly WeeklyScheduleDefinition[] = [
  { weekday: 0, day: weekdayNames[0], timeRanges: [] },
  { weekday: 1, day: weekdayNames[1], timeRanges: daytimeHours },
  { weekday: 2, day: weekdayNames[2], timeRanges: daytimeHours },
  { weekday: 3, day: weekdayNames[3], timeRanges: daytimeHours },
  { weekday: 4, day: weekdayNames[4], timeRanges: daytimeHours },
  { weekday: 5, day: weekdayNames[5], timeRanges: daytimeHours },
  { weekday: 6, day: weekdayNames[6], timeRanges: daytimeHours },
];

function formatTimeRange(range: PublicBusinessTimeRange) {
  return `${range.opensAt} – ${range.closesAt}`;
}

const openingHours: readonly PublicBusinessHours[] = weeklySchedule.map((schedule) => ({
  ...schedule,
  periods: schedule.timeRanges.length ? schedule.timeRanges.map(formatTimeRange) : ["Fechado"],
}));

/** Fonte única para conteúdo público que não vem de uma rota pública. */
export const publicBusinessInfo: PublicBusinessInfo = {
  name: "LD Barbearia",
  timezone: BUSINESS_TIME_ZONE,
  location: {
    addressLines: [
      "Tv. Evaristo Urias de Paula, 138",
      "Bela Vista, Barretos - SP",
      "CEP 14781-087",
    ],
    streetAddress: "Tv. Evaristo Urias de Paula, 138",
    neighborhood: "Bela Vista",
    city: "Barretos",
    state: "SP",
    postalCode: "14781-087",
    latitude: -20.5457217,
    longitude: -48.5657662,
    googleMapsEmbedUrl: "https://www.google.com/maps?q=-20.5457217%2C-48.5657662&z=17&output=embed",
    googleMapsPlaceUrl:
      "https://www.google.com/maps/place/Tv.+Evaristo+Urias+de+Paula,+138+-+Bela+Vista,+Barretos+-+SP,+14781-087/@-20.5457167,-48.5683411,17z/data=!3m1!4b1!4m6!3m5!1s0x94bb8529d70748cf:0x91eced9e6a7f29b1!8m2!3d-20.5457217!4d-48.5657662!16s%2Fg%2F11df7lgwv2",
    googleMapsDirectionsUrl:
      "https://www.google.com/maps/dir/?api=1&destination=-20.5457217%2C-48.5657662",
  },
  contact: {
    displayPhone: "(17) 99154-4075",
    phoneUrl: "tel:+5517991544075",
    whatsappUrl: "https://wa.me/5517991544075",
    instagramHandle: "@of_ldbarbearia",
    instagramUrl: "https://www.instagram.com/of_ldbarbearia/",
  },
  amenities: [
    { id: "wifi", label: "Wi-Fi" },
    { id: "children", label: "Atende crianças" },
  ],
  products: {
    sellsClothing: true,
    message: "Também temos peças de roupa disponíveis na barbearia. Consulte as opções no local.",
  },
  paymentMethods: [],
  openingHours,
};

export type BusinessLocalDate = {
  localDate: string;
  weekday: BusinessWeekday;
  minutesSinceMidnight: number;
};

export type BusinessNextOpening = {
  weekday: BusinessWeekday;
  day: string;
  localDate: string;
  opensAt: string;
  /** 0 para hoje, 1 para amanhã e assim por diante. */
  daysFromToday: number;
};

export type BusinessStatus =
  | {
      status: "open";
      label: "Aberto";
      message: string;
      currentDay: PublicBusinessHours;
      closesAt: string;
      nextOpening: BusinessNextOpening | null;
    }
  | {
      status: "break";
      label: "Intervalo";
      message: string;
      currentDay: PublicBusinessHours;
      opensAt: string;
      nextOpening: BusinessNextOpening;
    }
  | {
      status: "closed";
      label: "Fechado";
      message: string;
      currentDay: PublicBusinessHours;
      nextOpening: BusinessNextOpening;
    };

function minutesFromTime(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function datePartsInBusinessTimezone(date: Date): BusinessLocalDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const weekday = weekdayFromIntl[values.weekday?.toLowerCase()];

  if (weekday === undefined) {
    throw new RangeError("Não foi possível identificar o dia da semana da barbearia.");
  }

  return {
    localDate: `${values.year}-${values.month}-${values.day}`,
    weekday,
    minutesSinceMidnight: Number(values.hour) * 60 + Number(values.minute),
  };
}

function localDateAfter(localDate: string, days: number) {
  const [year, month, day] = localDate.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

function nextBusinessWeekday(weekday: BusinessWeekday, days: number): BusinessWeekday {
  return ((weekday + days) % 7) as BusinessWeekday;
}

function formatNextOpeningMessage(nextOpening: BusinessNextOpening) {
  if (nextOpening.daysFromToday === 0) {
    return `Abre às ${nextOpening.opensAt}`;
  }

  if (nextOpening.daysFromToday === 1) {
    return `Abre amanhã às ${nextOpening.opensAt}`;
  }

  return `Abre ${nextOpening.day.toLowerCase()} às ${nextOpening.opensAt}`;
}

function findNextOpening(localDate: string, weekday: BusinessWeekday, minimumMinutes: number) {
  for (let daysFromToday = 0; daysFromToday <= 7; daysFromToday += 1) {
    const nextWeekday = nextBusinessWeekday(weekday, daysFromToday);
    const nextDay = getBusinessHoursForWeekday(nextWeekday);
    const nextRange = nextDay.timeRanges.find(
      (range) => daysFromToday > 0 || minutesFromTime(range.opensAt) > minimumMinutes,
    );

    if (nextRange) {
      return {
        weekday: nextWeekday,
        day: nextDay.day,
        localDate: localDateAfter(localDate, daysFromToday),
        opensAt: nextRange.opensAt,
        daysFromToday,
      } satisfies BusinessNextOpening;
    }
  }

  throw new RangeError("Não há um próximo horário de abertura configurado.");
}

/** Retorna o dia da semana da LD no fuso America/Sao_Paulo. */
export function getBusinessWeekday(date = new Date()): BusinessWeekday {
  return datePartsInBusinessTimezone(date).weekday;
}

/** Retorna a configuração de um dia da semana sem reproduzir horários em componentes. */
export function getBusinessHoursForWeekday(weekday: BusinessWeekday): PublicBusinessHours {
  const schedule = publicBusinessInfo.openingHours.find((item) => item.weekday === weekday);

  if (!schedule) {
    throw new RangeError(`Não há horário configurado para o dia ${weekday}.`);
  }

  return schedule;
}

/** Retorna o dia local atual da LD. */
export function getCurrentBusinessDay(date = new Date()): PublicBusinessHours {
  const { weekday } = datePartsInBusinessTimezone(date);
  return getBusinessHoursForWeekday(weekday);
}

/** Útil para destacar o dia atual em uma lista de horários. */
export function isCurrentBusinessDay(weekday: BusinessWeekday, date = new Date()) {
  return getBusinessWeekday(date) === weekday;
}

/**
 * Calcula o estado comercial com o intervalo de almoço (12:00–14:00) e o
 * próximo evento no fuso horário oficial. As bordas seguem intervalos fechados
 * na abertura e abertos no fechamento: 12:00 já é intervalo e 19:00 fechado.
 */
export function getBusinessStatus(date = new Date()): BusinessStatus {
  const local = datePartsInBusinessTimezone(date);
  const currentDay = getBusinessHoursForWeekday(local.weekday);
  const firstRange = currentDay.timeRanges[0];

  if (!firstRange || local.minutesSinceMidnight < minutesFromTime(firstRange.opensAt)) {
    const nextOpening = findNextOpening(local.localDate, local.weekday, local.minutesSinceMidnight);
    return {
      status: "closed",
      label: "Fechado",
      message: formatNextOpeningMessage(nextOpening),
      currentDay,
      nextOpening,
    };
  }

  for (let index = 0; index < currentDay.timeRanges.length; index += 1) {
    const range = currentDay.timeRanges[index];
    const opensAt = minutesFromTime(range.opensAt);
    const closesAt = minutesFromTime(range.closesAt);
    const nextRange = currentDay.timeRanges[index + 1];

    if (local.minutesSinceMidnight >= opensAt && local.minutesSinceMidnight < closesAt) {
      return {
        status: "open",
        label: "Aberto",
        message: `Fecha às ${range.closesAt}`,
        currentDay,
        closesAt: range.closesAt,
        nextOpening: nextRange
          ? {
              weekday: currentDay.weekday,
              day: currentDay.day,
              localDate: local.localDate,
              opensAt: nextRange.opensAt,
              daysFromToday: 0,
            }
          : null,
      };
    }

    if (nextRange && local.minutesSinceMidnight < minutesFromTime(nextRange.opensAt)) {
      const nextOpening: BusinessNextOpening = {
        weekday: currentDay.weekday,
        day: currentDay.day,
        localDate: local.localDate,
        opensAt: nextRange.opensAt,
        daysFromToday: 0,
      };

      return {
        status: "break",
        label: "Intervalo",
        message: `Retorna às ${nextOpening.opensAt}`,
        currentDay,
        opensAt: nextOpening.opensAt,
        nextOpening,
      };
    }
  }

  const nextOpening = findNextOpening(local.localDate, local.weekday, local.minutesSinceMidnight);
  return {
    status: "closed",
    label: "Fechado",
    message: formatNextOpeningMessage(nextOpening),
    currentDay,
    nextOpening,
  };
}
