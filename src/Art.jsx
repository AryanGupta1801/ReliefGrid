function Crate({ x, y }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <path fill="var(--pale)" d="M0 0 26-12 53 0V29L27 42 0 29Z" />
      <path d="M0 0 27 12 53 0M27 12V42M12-5 39 7V17L44 15V4L17-8Z" />
      <path fill="currentColor" opacity=".17" d="M27 12 53 0V29L27 42Z" />
      <path d="M5 19 13 23M5 23 10 26" />
    </g>
  )
}
export function Art({ index }) {
  return (
    <svg
      aria-hidden="true"
      className="art"
      viewBox="0 0 180 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {index === 0 ? (
        <g>
          <g opacity=".65">
            <circle cx="117" cy="56" r="51" strokeDasharray="3 6" />
            <circle cx="117" cy="56" r="40" />
            <circle cx="117" cy="56" r="28" />
            <path d="M117 9V104M66 56H168M88 27 146 85M146 27 88 85" />
          </g>
          <path d="M26 106 57 72 68 81 100 44 144 96 161 73 184 101V122H26Z" fill="var(--pale)" />
          <path d="M16 115 56 87 83 101 117 76 132 84 163 52 189 67M51 111 79 106 115 88 128 99 167 67 192 85M70 108 107 102 135 109 175 83 185 94M45 105 66 86M86 60 92 66 101 59 106 65 111 60" />
          <g fill="var(--pale)" strokeWidth="2">
            <path d="M117 74 100 50A20 20 0 1 1 134 50Z" />
            <circle cx="117" cy="40" r="7" fill="currentColor" />
          </g>
        </g>
      ) : index === 1 ? (
        <g>
          <path d="M18 122Q85 72 186 102M38 121Q93 83 180 107M62 122Q112 94 193 116" />
          <path d="M45 109Q65 80 101 86T170 79" strokeDasharray="3 5" />
          <g transform="translate(112 46) rotate(-32)">
            <path fill="var(--pale)" d="M-62-11H-20V10H-62ZM20-11H62V10H20ZM-12-16H12V14H-12Z" />
            <path d="M-20 0H-12M12 0H20M-62-1H-20M20-1H62M-52-11V10M-41-11V10M-30-11V10M30-11V10M41-11V10M52-11V10M-8-11H8V8H-8ZM0 14V21M-13 29Q0 13 13 29Z" />
            <path d="M-8 36Q0 43 8 36M-14 42Q0 55 14 42" strokeWidth="2" />
          </g>
        </g>
      ) : index === 2 ? (
        <g>
          <path d="M8 116 100 71 185 111M47 117 69 106 95 120M65 116 70 114M36 103 88 79M137 110 166 98M140 114 177 99" />
          <Crate x="114" y="60" />
          <Crate x="55" y="60" />
          <Crate x="85" y="76" />
          <Crate x="85" y="29" />
        </g>
      ) : (
        <g transform="translate(0 9)">
          <path d="M17 93H169M30 98H143M63 103H115M46 66H16M51 73H33M50 78H43M60 38H37M49 43H29M80 17H55M40 55H13M95 22H41" />
          <path fill="var(--pale)" d="M60 71V28H122V41H148L164 61V82H54V71Z" />
          <path
            d="M122 41V81M60 71H122M129 47H145L155 61H129ZM130 66H135M164 70H157V75H164M93 38V61M81 50H105"
            strokeWidth="2"
          />
          {[74, 142].map((x) => (
            <g key={x}>
              <circle cx={x} cy="82" r="10" fill="var(--pale)" strokeWidth="2" />
              <circle cx={x} cy="82" r="4" />
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
