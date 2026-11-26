import { AirportArt } from "./airport-art";
import { KitchenArt } from "./kitchen-art";

export function BodyArt() {
  return (
    <svg
      viewBox="0 0 600 800"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="scene-svg"
    >
      <ellipse cx="300" cy="778" rx="120" ry="12" fill="var(--art-shadow)" />
      <path d="M255 163h90v64h-90z" fill="var(--art-skin)" />
      <ellipse cx="300" cy="91" rx="58" ry="77" fill="var(--art-skin)" />
      <path
        d="M244 77q-8-77 57-77 66 0 58 78l-19-37q-51 20-88 0z"
        fill="var(--art-hair)"
      />
      <path
        d="M228 208q-22 2-38 32l-20 122-24 111q-5 21 14 26 18 5 25-16l36-113 29-103z"
        fill="var(--art-skin)"
      />
      <path
        d="M372 208q22 2 38 32l20 122 24 111q5 21-14 26-18 5-25-16l-36-113-29-103z"
        fill="var(--art-skin)"
      />
      <path
        d="M153 464q-14 2-14 22l-3 24 6 4 5-19 1 26 7 2 1-25 4 27 7-2-2-28 7 25 6-4-6-38q-5-15-19-14zM447 464q14 2 14 22l3 24-6 4-5-19-1 26-7 2-1-25-4 27-7-2 2-28-7 25-6-4 6-38q5-15 19-14z"
        fill="var(--art-skin)"
      />
      <path
        d="M231 205l42-9q27 22 54 0l42 9 37 40-29 41-21-15 10 214H234l10-214-21 15-29-41z"
        fill="var(--art-shirt)"
        stroke="var(--art-shirt-line)"
        strokeWidth="3"
      />
      <path
        d="M235 469h130l-8 158-15 126h-50l8-146-8-76-12 76-8 146h-50l2-151z"
        fill="var(--art-trousers)"
        stroke="var(--art-trousers-line)"
        strokeWidth="3"
      />
      <path
        d="M223 746h49v25l-23 13h-45q-6-13 19-21zM292 746h50l17 17q25 9 19 21h-57l-29-13z"
        fill="var(--art-shoes)"
      />
      <path
        d="M271 92h7m44 0h7"
        stroke="var(--art-hair)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M287 125q13 8 26 0"
        fill="none"
        stroke="var(--art-hair)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RoomArt() {
  return (
    <svg viewBox="0 0 900 560" aria-hidden="true" className="scene-svg">
      <rect width="900" height="560" fill="var(--art-wall)" />
      <path d="M0 385h900v175H0z" fill="var(--art-floor)" />
      <path d="M0 385h900" stroke="var(--art-outline)" strokeWidth="4" />
      <rect
        x="30"
        y="120"
        width="105"
        height="265"
        rx="5"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <circle cx="116" cy="260" r="5" fill="var(--art-outline)" />
      <rect
        x="495"
        y="45"
        width="260"
        height="190"
        rx="9"
        fill="var(--art-sky)"
        stroke="var(--art-outline)"
        strokeWidth="6"
      />
      <path
        d="M625 45v190M495 140h260"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
      <circle cx="693" cy="93" r="23" fill="var(--art-sun)" />
      <path
        d="M499 230l79-70 72 70 62-60 37 60"
        fill="var(--art-leaf)"
        opacity=".65"
      />
      <ellipse cx="430" cy="477" rx="245" ry="65" fill="var(--art-rug)" />
      <rect
        x="167"
        y="290"
        width="235"
        height="108"
        rx="26"
        fill="var(--art-sofa)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <rect
        x="153"
        y="343"
        width="258"
        height="78"
        rx="22"
        fill="var(--art-sofa)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <path
        d="M180 420v25m206-25v25M281 302v105"
        stroke="var(--art-outline)"
        strokeWidth="6"
      />
      <ellipse
        cx="460"
        cy="403"
        rx="107"
        ry="37"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M400 422l-16 61m135-61 14 61"
        stroke="var(--art-outline)"
        strokeWidth="8"
      />
      <rect
        x="604"
        y="325"
        width="191"
        height="100"
        rx="12"
        fill="var(--art-bedding)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect
        x="584"
        y="378"
        width="230"
        height="61"
        rx="8"
        fill="var(--art-shirt)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect x="617" y="343" width="63" height="30" rx="10" fill="var(--card)" />
      <path
        d="M599 439v32m200-32v32"
        stroke="var(--art-outline)"
        strokeWidth="7"
      />
      <path
        d="M436 251v108m-24 0h49"
        stroke="var(--art-outline)"
        strokeWidth="6"
      />
      <path
        d="M405 250h65l-13-59h-39z"
        fill="var(--art-sun)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <path d="M198 153h200v15H198z" fill="var(--art-wood)" />
      <path
        d="M216 151v-50h20v50m11 0v-61h18v61m12 0v-43h24v43m22 0v-35h41v35"
        stroke="var(--art-trousers)"
        strokeWidth="10"
      />
      <ellipse
        cx="824"
        cy="155"
        rx="45"
        ry="71"
        fill="var(--art-sky)"
        stroke="var(--art-wood)"
        strokeWidth="12"
      />
      <path
        d="M808 116l27 56"
        stroke="var(--card)"
        strokeWidth="8"
        opacity=".8"
      />
      <path
        d="M500 473v-55h58v55m-56-28h54m-51 27-8 50m58-50 8 50"
        fill="var(--art-sofa)"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
    </svg>
  );
}

export function MallArt() {
  return (
    <svg viewBox="0 0 900 560" aria-hidden="true" className="scene-svg">
      <rect width="900" height="560" fill="var(--art-wall)" />
      <path d="M0 420h900v140H0z" fill="var(--art-floor)" />
      <path
        d="M0 280h900M0 289h900"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
      <path
        d="M0 235h900m-870 0v45m70-45v45m70-45v45m70-45v45m70-45v45m70-45v45m70-45v45m70-45v45m70-45v45m70-45v45m70-45v45m70-45v45m70-45v45"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <rect
        x="35"
        y="305"
        width="116"
        height="183"
        rx="5"
        fill="var(--art-sky)"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
      <path d="M93 305v183" stroke="var(--art-outline)" strokeWidth="3" />
      <rect
        x="35"
        y="51"
        width="122"
        height="46"
        rx="8"
        fill="var(--art-shirt)"
      />
      <text
        x="96"
        y="80"
        textAnchor="middle"
        fill="var(--foreground)"
        fontSize="20"
      >
        EXIT →
      </text>
      <rect
        x="731"
        y="75"
        width="125"
        height="205"
        rx="5"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path d="M795 76v205" stroke="var(--art-outline)" strokeWidth="3" />
      <rect
        x="766"
        y="44"
        width="63"
        height="26"
        rx="6"
        fill="var(--art-sky)"
      />
      <text
        x="797"
        y="63"
        textAnchor="middle"
        fontSize="16"
        fill="var(--foreground)"
      >
        ↑ ↓
      </text>
      <path
        d="M302 408l232-141h75L377 426z"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M310 389l223-140h70"
        fill="none"
        stroke="var(--art-outline)"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M341 392h40v-24h40v-24h40v-24h40v-24h40"
        fill="none"
        stroke="var(--card)"
        strokeWidth="4"
      />
      <rect
        x="568"
        y="369"
        width="258"
        height="104"
        rx="7"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect
        x="675"
        y="318"
        width="69"
        height="48"
        rx="6"
        fill="var(--art-trousers)"
      />
      <path d="M711 365v8" stroke="var(--art-outline)" strokeWidth="8" />
      <rect x="766" y="389" width="37" height="66" rx="3" fill="var(--card)" />
      <path
        d="M775 405h19m-19 10h19m-19 10h15"
        stroke="var(--muted-foreground)"
        strokeWidth="2"
      />
      <rect
        x="236"
        y="61"
        width="168"
        height="110"
        rx="10"
        fill="var(--art-sale)"
      />
      <text
        x="320"
        y="109"
        textAnchor="middle"
        fill="var(--card)"
        fontSize="32"
        fontWeight="700"
      >
        SALE
      </text>
      <path d="M258 133h122" stroke="var(--card)" strokeWidth="3" />
      <path
        d="M191 343h90v40h-90z"
        fill="var(--art-shirt)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <path
        d="M235 383v56m-28 0h56"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
      {[435, 478, 521].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={446 - i * 10} r="12" fill="var(--art-skin)" />
          <path
            d={`M${x} ${460 - i * 10}v38m-11-20h22m-11 20-10 24m10-24 10 24`}
            stroke="var(--art-trousers)"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </g>
      ))}
    </svg>
  );
}

export function DigitalArt() {
  return (
    <svg viewBox="0 0 900 560" aria-hidden="true" className="scene-svg">
      <rect width="900" height="560" fill="var(--art-wall)" />
      <path d="M0 420h900v140H0z" fill="var(--art-floor)" />
      <path
        d="M30 472h840M205 300v170m245-170v170m245-170v170"
        stroke="var(--art-outline)"
        strokeWidth="29"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M30 472h840"
        stroke="var(--card)"
        strokeWidth="3"
        strokeDasharray="16 16"
      />
      <path
        d="M115 200l90-80 90 80v140H115z"
        fill="var(--art-shirt)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect x="160" y="219" width="90" height="68" rx="7" fill="var(--card)" />
      <path
        d="M174 238h62m-62 18h46"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <ellipse
        cx="450"
        cy="155"
        rx="89"
        ry="27"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M361 155v158q89 48 178 0V155"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M361 205q89 48 178 0m-178 54q89 48 178 0"
        fill="none"
        stroke="var(--card)"
        strokeWidth="4"
      />
      <path
        d="M618 340V190h154v150"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
      <path
        d="M627 224h136m-136 47h136m-105-80v149m47-149v149"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path d="M675 176l19-35 19 35-8 32h-22z" fill="var(--art-sale)" />
      <circle cx="205" cy="472" r="10" fill="var(--art-sun)" />
      <circle cx="450" cy="472" r="10" fill="var(--art-sun)" />
      <circle cx="695" cy="472" r="10" fill="var(--art-sun)" />
    </svg>
  );
}

export function SceneArt({ kind }: { kind: string }) {
  return kind === "airport" ? (
    <AirportArt />
  ) : kind === "kitchen" ? (
    <KitchenArt />
  ) : kind === "digital-neighborhood" ? (
    <DigitalArt />
  ) : kind === "body" ? (
    <BodyArt />
  ) : kind === "room" ? (
    <RoomArt />
  ) : (
    <MallArt />
  );
}
