// Original project airport scene from design/step-06; Claude Code/DeepSeek draft reviewed before use.
export function AirportArt() {
  return (
    <svg
      viewBox="0 0 900 560"
      className="scene-svg"
      aria-hidden="true"
      preserveAspectRatio="none"
      data-scene="airport"
    >
      <rect width="900" height="560" fill="var(--art-wall)" />
      <rect y="430" width="900" height="130" fill="var(--art-floor)" />
      <path d="M0 430h900" stroke="var(--art-outline)" strokeWidth="4" />

      <rect
        x="28"
        y="26"
        width="844"
        height="212"
        rx="8"
        fill="var(--art-sky)"
        stroke="var(--art-outline)"
        strokeWidth="7"
      />
      <circle cx="104" cy="76" r="18" fill="var(--art-sun)" />
      <path
        d="M246 98q0-13 13-13 5-10 16-5 9-5 15 4 13 0 13 14z"
        fill="var(--art-wall)"
        opacity=".85"
      />
      <path
        d="M708 70q0-11 11-11 4-9 14-5 8-4 13 3 11 1 11 13z"
        fill="var(--art-wall)"
        opacity=".8"
      />
      <path d="M31 152h838v83H31z" fill="var(--art-leaf)" opacity=".5" />
      <path
        d="M31 152h838"
        stroke="var(--art-outline)"
        strokeWidth="2"
        opacity=".3"
      />

      <path
        d="M48 170h408l-10 48H64z"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <path
        d="M60 197h372"
        stroke="var(--art-wall)"
        strokeWidth="4"
        strokeDasharray="20 14"
      />
      <path
        d="M62 176v16M74 175v20M86 174v23M98 173v25"
        stroke="var(--art-wall)"
        strokeWidth="3"
      />
      <path
        d="M52 172h402M56 214h386"
        stroke="var(--art-wall)"
        strokeWidth="2"
        opacity=".65"
      />

      <path d="M474 194h392v41H474z" fill="var(--art-floor)" />
      <path
        d="M474 194h392"
        stroke="var(--art-outline)"
        strokeWidth="3"
        opacity=".5"
      />
      <path
        d="M506 230h330"
        stroke="var(--art-sun)"
        strokeWidth="4"
        opacity=".65"
      />

      <g>
        <ellipse cx="686" cy="210" rx="112" ry="7" fill="var(--art-shadow)" />
        <path
          d="M744 158l30-46h26l-10 46z"
          fill="var(--art-sale)"
          stroke="var(--art-outline)"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M756 158l32-16 8 10-34 12z"
          fill="var(--art-sale)"
          stroke="var(--art-outline)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M586 170q0-20 24-20h144q24 0 34 20-10 20-34 20H610q-24 0-24-20z"
          fill="var(--art-wall)"
          stroke="var(--art-outline)"
          strokeWidth="4"
        />
        <path
          d="M600 158q11-4 19 1l-4 10h-17z"
          fill="var(--art-sky)"
          stroke="var(--art-outline)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M636 165h88"
          stroke="var(--art-sky)"
          strokeWidth="8"
          strokeDasharray="0 16"
          strokeLinecap="round"
        />
        <path
          d="M674 178l-26 28h88l-18-28z"
          fill="var(--art-shirt)"
          stroke="var(--art-outline)"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <rect
          x="686"
          y="192"
          width="32"
          height="13"
          rx="6.5"
          fill="var(--art-wall)"
          stroke="var(--art-outline)"
          strokeWidth="3"
        />
        <path
          d="M620 188v14M746 188v14"
          stroke="var(--art-outline)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="620" cy="206" r="6" fill="var(--art-outline)" />
        <circle cx="746" cy="206" r="6" fill="var(--art-outline)" />
        <circle cx="620" cy="206" r="2" fill="var(--art-wall)" />
        <circle cx="746" cy="206" r="2" fill="var(--art-wall)" />
      </g>

      <path d="M480 27v210" stroke="var(--art-outline)" strokeWidth="6" />
      <rect
        x="20"
        y="238"
        width="860"
        height="12"
        rx="3"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />

      <path
        d="M568 250v14M664 250v14"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
      <rect
        x="510"
        y="262"
        width="212"
        height="52"
        rx="8"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M531 288h34m-10-9 10 9-10 9"
        fill="none"
        stroke="var(--art-wall)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M575 266v44M640 266v44"
        stroke="var(--art-wall)"
        strokeWidth="1.5"
        opacity=".35"
      />
      <rect
        x="589"
        y="274"
        width="26"
        height="22"
        rx="3"
        fill="none"
        stroke="var(--art-wall)"
        strokeWidth="4"
      />
      <path
        d="M596 274v-5h12v5"
        fill="none"
        stroke="var(--art-wall)"
        strokeWidth="4"
      />
      <path
        d="M648 282h30q6 0 8 4-2 4-8 4h-30q-6 0-6-4t6-4z"
        fill="var(--art-wall)"
      />
      <path d="M676 282l10-12h6l-4 12z" fill="var(--art-wall)" />
      <path d="M658 290l-8 10h30l-6-10z" fill="var(--art-wall)" opacity=".8" />

      <rect
        x="58"
        y="286"
        width="195"
        height="54"
        rx="4"
        fill="var(--art-shirt)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect
        x="110"
        y="304"
        width="56"
        height="30"
        rx="3"
        fill="var(--art-outline)"
      />
      <rect x="115" y="309" width="46" height="20" fill="var(--art-sky)" />
      <path d="M138 334v6" stroke="var(--art-outline)" strokeWidth="4" />
      <rect
        x="38"
        y="340"
        width="234"
        height="16"
        rx="4"
        fill="var(--art-wall)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect
        x="45"
        y="356"
        width="220"
        height="74"
        rx="6"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M155 360v54M45 382h220"
        stroke="var(--art-outline)"
        strokeWidth="2"
        opacity=".35"
      />
      <rect
        x="200"
        y="324"
        width="24"
        height="15"
        rx="3"
        fill="var(--art-sun)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <circle cx="212" cy="331" r="2.5" fill="var(--art-outline)" />

      <ellipse cx="190" cy="438" rx="128" ry="8" fill="var(--art-shadow)" />
      <rect
        x="62"
        y="398"
        width="242"
        height="32"
        rx="16"
        fill="var(--art-outline)"
      />
      <path
        d="M78 410h210"
        stroke="var(--art-wall)"
        strokeWidth="3"
        opacity=".45"
      />
      <circle
        cx="88"
        cy="428"
        r="6"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <circle
        cx="124"
        cy="428"
        r="6"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <circle
        cx="160"
        cy="428"
        r="6"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <circle
        cx="196"
        cy="428"
        r="6"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <circle
        cx="232"
        cy="428"
        r="6"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <circle
        cx="268"
        cy="428"
        r="6"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <path
        d="M110 428v12M255 428v12"
        stroke="var(--art-outline)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M126 388q0-14 14-14h34q14 0 14 14v14H126z"
        fill="var(--art-leaf)"
        stroke="var(--art-outline)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M140 374v-6h30v6M126 391h62"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <circle cx="188" cy="384" r="4" fill="var(--art-sun)" />

      <path
        d="M140 430v130M340 430l-40 130M560 430v130M740 430l40 130"
        stroke="var(--art-outline)"
        strokeWidth="2"
        opacity=".12"
      />
      <path
        d="M0 482h900M0 534h900"
        stroke="var(--art-outline)"
        strokeWidth="2"
        opacity=".12"
      />

      <ellipse cx="396" cy="439" rx="82" ry="6" fill="var(--art-shadow)" />
      <path
        d="M356 438V320q0-20 20-20h40q20 0 20 20v118z"
        fill="var(--art-outline)"
        opacity=".85"
      />
      <path
        d="M322 438V316q0-46 46-46h56q46 0 46 46v122h-34V320q0-20-20-20h-40q-20 0-20 20v118z"
        fill="var(--art-shirt)"
        stroke="var(--art-outline)"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <rect
        x="306"
        y="430"
        width="38"
        height="12"
        rx="4"
        fill="var(--art-outline)"
      />
      <rect
        x="448"
        y="430"
        width="38"
        height="12"
        rx="4"
        fill="var(--art-outline)"
      />
      <circle cx="382" cy="288" r="5" fill="var(--art-sale)" />
      <circle cx="398" cy="285" r="5" fill="var(--art-sun)" />
      <circle cx="414" cy="288" r="5" fill="var(--art-leaf)" />
      <rect
        x="362"
        y="404"
        width="96"
        height="18"
        rx="4"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <rect
        x="382"
        y="386"
        width="48"
        height="18"
        rx="3"
        fill="var(--art-sun)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <path
        d="M392 392h28M392 398h20"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <rect
        x="476"
        y="344"
        width="34"
        height="64"
        rx="5"
        fill="var(--art-shirt)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect
        x="482"
        y="352"
        width="22"
        height="18"
        fill="var(--art-sky)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <circle
        cx="493"
        cy="384"
        r="5"
        fill="var(--art-sun)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <path
        d="M493 408v12"
        stroke="var(--art-outline)"
        strokeWidth="5"
        strokeLinecap="round"
      />

      <circle
        cx="806"
        cy="270"
        r="18"
        fill="var(--art-sun)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M795 271h18q4 0 5 3-1 3-5 3h-18q-4 0-4-3t4-3z"
        fill="var(--art-outline)"
      />
      <path d="M809 271l7-8h4l-3 8z" fill="var(--art-outline)" />
      <path d="M801 277l-5 6h18l-4-6z" fill="var(--art-outline)" opacity=".7" />
      <path
        d="M760 430V332q0-46 46-46t46 46v98z"
        fill="var(--art-sky)"
        stroke="var(--art-outline)"
        strokeWidth="6"
      />
      <path
        d="M774 430V334q0-32 32-32t32 32v96"
        fill="none"
        stroke="var(--art-outline)"
        strokeWidth="3"
        opacity=".4"
      />
      <rect
        x="752"
        y="422"
        width="108"
        height="10"
        rx="4"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <rect
        x="716"
        y="372"
        width="68"
        height="58"
        rx="5"
        fill="var(--art-sale)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect
        x="710"
        y="362"
        width="80"
        height="12"
        rx="3"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <rect
        x="736"
        y="340"
        width="28"
        height="20"
        rx="3"
        fill="var(--art-outline)"
      />
      <rect x="741" y="345" width="18" height="10" fill="var(--art-sky)" />
      <path d="M750 360v3" stroke="var(--art-outline)" strokeWidth="3" />

      <ellipse cx="646" cy="441" rx="72" ry="6" fill="var(--art-shadow)" />
      <rect
        x="580"
        y="424"
        width="136"
        height="8"
        rx="4"
        fill="var(--art-outline)"
      />
      <rect
        x="584"
        y="378"
        width="32"
        height="38"
        rx="7"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="3.5"
      />
      <rect
        x="630"
        y="378"
        width="32"
        height="38"
        rx="7"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="3.5"
      />
      <rect
        x="676"
        y="378"
        width="32"
        height="38"
        rx="7"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="3.5"
      />
      <rect
        x="584"
        y="410"
        width="32"
        height="10"
        rx="4"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <rect
        x="630"
        y="410"
        width="32"
        height="10"
        rx="4"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <rect
        x="676"
        y="410"
        width="32"
        height="10"
        rx="4"
        fill="var(--art-trousers)"
        stroke="var(--art-outline)"
        strokeWidth="3"
      />
      <circle cx="600" cy="396" r="4" fill="var(--art-sun)" />
      <circle cx="646" cy="396" r="4" fill="var(--art-sun)" />
      <circle cx="692" cy="396" r="4" fill="var(--art-sun)" />
      <path
        d="M596 420v6M612 420v6M642 420v6M658 420v6M688 420v6M704 420v6"
        stroke="var(--art-outline)"
        strokeWidth="4"
        strokeLinecap="round"
      />

      <ellipse cx="150" cy="534" rx="62" ry="7" fill="var(--art-shadow)" />
      <rect
        x="100"
        y="466"
        width="102"
        height="58"
        rx="10"
        fill="var(--art-sale)"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
      <path
        d="M126 466v-10q0-7 7-7h36q7 0 7 7v10"
        fill="none"
        stroke="var(--art-outline)"
        strokeWidth="5"
      />
      <path d="M104 488h94" stroke="var(--art-sun)" strokeWidth="8" />
      <path
        d="M100 508h102"
        stroke="var(--art-outline)"
        strokeWidth="2"
        opacity=".35"
      />
      <circle
        cx="176"
        cy="500"
        r="7"
        fill="var(--art-wall)"
        stroke="var(--art-outline)"
        strokeWidth="2"
      />
      <rect
        x="198"
        y="486"
        width="8"
        height="18"
        rx="4"
        fill="var(--art-outline)"
      />
      <circle cx="117" cy="526" r="6" fill="var(--art-outline)" />
      <circle cx="185" cy="526" r="6" fill="var(--art-outline)" />

      <ellipse cx="310" cy="535" rx="74" ry="8" fill="var(--art-shadow)" />
      <circle cx="266" cy="518" r="13" fill="var(--art-outline)" />
      <circle cx="266" cy="518" r="4" fill="var(--art-sun)" />
      <circle cx="354" cy="518" r="13" fill="var(--art-outline)" />
      <circle cx="354" cy="518" r="4" fill="var(--art-sun)" />
      <rect
        x="248"
        y="498"
        width="122"
        height="12"
        rx="4"
        fill="var(--art-wood)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M348 500V450q0-10 10-10h10"
        fill="none"
        stroke="var(--art-outline)"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M354 440h16"
        stroke="var(--art-outline)"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <rect
        x="262"
        y="444"
        width="72"
        height="54"
        rx="5"
        fill="var(--art-shirt)"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />
      <path
        d="M286 446v50M312 446v50"
        stroke="var(--art-outline)"
        strokeWidth="2"
        opacity=".3"
      />
      <path
        d="M288 444v-8h20v8"
        fill="none"
        stroke="var(--art-outline)"
        strokeWidth="4"
      />

      <ellipse cx="528" cy="532" rx="66" ry="7" fill="var(--art-shadow)" />
      <g transform="rotate(-4 528 493)">
        <rect
          x="466"
          y="458"
          width="124"
          height="68"
          rx="7"
          fill="var(--art-trousers)"
          stroke="var(--art-outline)"
          strokeWidth="4"
        />
        <rect
          x="474"
          y="464"
          width="52"
          height="56"
          rx="3"
          fill="var(--art-wall)"
          stroke="var(--art-outline)"
          strokeWidth="3"
        />
        <rect
          x="530"
          y="464"
          width="52"
          height="56"
          rx="3"
          fill="var(--art-wall)"
          stroke="var(--art-outline)"
          strokeWidth="3"
        />
        <path d="M528 466v52" stroke="var(--art-outline)" strokeWidth="3" />
        <rect
          x="482"
          y="476"
          width="22"
          height="28"
          rx="2"
          fill="var(--art-skin)"
          stroke="var(--art-outline)"
          strokeWidth="2.5"
        />
        <circle cx="493" cy="485" r="5" fill="var(--art-outline)" />
        <path d="M486 501q7-9 14 0z" fill="var(--art-outline)" />
        <path
          d="M540 476h28M540 484h24M540 492h28M540 500h18"
          stroke="var(--art-outline)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle
          cx="558"
          cy="508"
          r="9"
          fill="none"
          stroke="var(--art-sale)"
          strokeWidth="3"
        />
      </g>

      <ellipse cx="690" cy="530" rx="72" ry="7" fill="var(--art-shadow)" />
      <g transform="rotate(3 690 492)">
        <rect
          x="620"
          y="462"
          width="142"
          height="58"
          rx="6"
          fill="var(--art-wall)"
          stroke="var(--art-outline)"
          strokeWidth="4"
        />
        <path
          d="M714 466v50"
          stroke="var(--art-outline)"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
        <path
          d="M632 476h24q5 0 6 4-1 4-6 4h-24q-5 0-5-4t5-4z"
          fill="var(--art-outline)"
        />
        <path d="M650 476l8-9h5l-3 9z" fill="var(--art-outline)" />
        <path
          d="M639 484l-5 8h22l-4-8z"
          fill="var(--art-outline)"
          opacity=".7"
        />
        <path
          d="M634 504h52"
          stroke="var(--art-outline)"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        <circle cx="632" cy="504" r="3" fill="var(--art-sale)" />
        <circle cx="688" cy="504" r="3" fill="var(--art-sale)" />
        <circle
          cx="736"
          cy="480"
          r="7"
          fill="var(--art-sun)"
          stroke="var(--art-outline)"
          strokeWidth="2"
        />
        <path
          d="M727 494h18M727 502h18"
          stroke="var(--art-outline)"
          strokeWidth="3"
          strokeLinecap="round"
          opacity=".6"
        />
      </g>
    </svg>
  );
}
