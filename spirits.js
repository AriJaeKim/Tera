// Original vector artwork for the three spirits. Each side is drawn once and mirrored.
function spiritArt(chapter) {
  const mirror = paths => paths + '<g transform="translate(240 0) scale(-1 1)">'+paths+'</g>';
  const fox = `
    ${mirror(`<g class="tails">
      <path fill="#c7473b" d="M117 186Q85 211 47 187Q11 166 22 121Q36 144 56 140Q18 123 34 82Q47 111 80 109L115 182Z"/>
      <path fill="#ff9a4e" d="M112 184Q73 212 42 174Q75 178 60 150Q91 161 101 127Z"/>
      <path fill="#fff2bd" d="M22 121Q35 140 54 140L42 145L54 156L38 153L35 165Q18 149 22 121M34 82Q43 101 58 104L48 112L52 123Q24 113 34 82"/>
    </g>`)}
    <path fill="#f37438" d="M85 128Q60 158 79 184L66 194Q66 204 93 201L119 193L154 201Q178 203 169 190L160 181Q179 157 152 126Z"/>
    <path fill="#fff2ce" d="M87 134L79 160L93 155L90 174L104 169L120 190L135 169L148 174L146 155L161 160L153 134Z"/>
    ${mirror(`<path fill="#fff5d9" d="M98 173Q91 196 95 204Q111 211 115 202L114 180"/>
      <path fill="#f97636" d="M60 99Q32 58 49 14Q91 30 106 65Z"/>
      <path fill="#703152" d="M63 80Q47 48 56 30L94 63Z"/>
      <path fill="#ffe6be" d="M61 81L56 52L68 64L69 53L86 75Z"/>`)}
    <path fill="url(#fur)" d="M120 46Q57 47 54 101L40 112L56 115L46 126L67 128Q87 150 120 150Q154 150 173 128L194 126L184 115L200 112L186 101Q181 47 120 46Z"/>
    <path fill="#fff3d8" d="M49 111L59 115L49 124L70 126Q120 170 170 126L191 124L181 115L191 111L153 117L120 103L86 117Z"/>
    ${mirror(`<path fill="#351a3e" d="M68 91L101 102Q92 125 77 109Z"/>
      <path fill="#ffce61" d="M79 99L95 104Q85 117 79 99Z" stroke="none"/>
      <path fill="#fff" d="M72 82L93 77L99 84L78 87Z" stroke="none"/>
      <path d="M60 111l12 5m-9 1 13 4" stroke="#cf4c3d"/>`)}
    <path fill="#fff3b1" d="M120 48L108 70L120 90L132 70Z"/>
    <path fill="#dd4153" d="M120 59L115 70L120 79L125 70Z" stroke="none"/>
    <path d="M114 117L120 122L126 117Z" fill="#351b38"/>
    <path d="M110 129Q116 131 120 124Q124 131 130 129" fill="none"/>
    <path fill="#922043" d="M86 143Q120 158 154 143L147 156L119 164L90 156Z"/>
    <circle cx="120" cy="163" r="10" fill="#ffdc74"/><path d="M115 165H125M120 165V172"/> `;
  const knight = `
    <path fill="#79395a" d="M108 81Q33 35 94 12Q140 -7 166 22Q110 11 126 67Z"/>
    <path fill="#331f53" d="M65 100L40 203L120 188L200 203L173 100Z"/>
    ${mirror(`<path fill="#6576a4" d="M119 103L68 97L43 136L60 160L83 147L90 171L73 202L111 207L120 180Z"/>
    <path fill="url(#iron)" d="M88 109L51 100L29 133L67 147Z"/>
    <path fill="#ffcf70" d="M34 127L70 139L66 146L29 133Z"/>
    <path fill="#b3caeb" d="M109 45L44 20L63 67L88 84Z"/>`)}
    <path fill="url(#iron)" d="M120 27Q58 30 64 96L85 118L120 139L155 118L176 96Q182 30 120 27Z"/>
    <path fill="#191934" d="M67 77L120 95L173 77L156 108L120 126L84 108Z"/>
    ${mirror('<path fill="#83fff6" d="M77 86L109 99L101 106L85 101Z"/>')}
    <path fill="#f5cb6e" d="M120 25L110 60L120 125L130 60Z"/>
    <path fill="#86e3ee" d="M120 132L95 155L120 212L145 155Z"/>
    <path fill="#ffe398" d="M69 138L120 152L171 138L157 160L120 164L83 160Z"/> `;
  const dragon = `
    ${mirror(`<path fill="#5a377e" d="M105 170Q76 74 9 48L29 95L4 147Q48 135 51 174L85 152Z"/>
    <path fill="#c66290" d="M80 139L29 77L40 107L23 129L54 124L58 149Z"/>
    <path fill="#382957" d="M83 90Q43 63 53 7L97 56Z"/>
    <path fill="#ffd081" d="M62 51Q50 26 53 7L77 35Z"/>`)}
    <path fill="#67448c" d="M119 112Q53 148 97 194Q156 235 202 180L223 190L214 148L179 171L192 173Q161 204 150 169L137 118Z"/>
    <path fill="#ffbd88" d="M115 128Q84 177 144 193L124 126Z"/>
    <path fill="#7650a0" d="M120 39L83 54L50 45L66 84L48 103L76 106L83 132L120 153L157 132L164 106L192 103L174 84L190 45L157 54Z"/>
    ${mirror(`<path fill="#27173c" d="M67 73L110 92L104 110L83 97Z"/>
    <path fill="#ff8384" d="M81 85L105 94L100 101Z" stroke="none"/>
    <path fill="white" d="M91 119L98 144L105 123Z"/>`)}
    <path fill="#e19dbb" d="M88 117L120 99L152 117L120 131Z"/>
    <path d="M106 114L112 117M134 114L128 117"/>
    <path fill="#ffe8ac" d="M120 17L106 51L120 85L134 51Z"/>
    <circle fill="#f24a78" cx="120" cy="51" r="7"/> `;
  return `<svg viewBox="0 0 240 230" role="img" aria-label="${["Ember fox","Iron warden","Eclipse wyrm"][chapter]}">
    <defs><linearGradient id="fur" x2="0" y2="1"><stop stop-color="#ffcc6b"/><stop offset="1" stop-color="#ec5033"/></linearGradient>
    <linearGradient id="iron"><stop stop-color="#4c598a"/><stop offset=".49" stop-color="#d2e4ff"/><stop offset=".51" stop-color="#7586ba"/><stop offset="1" stop-color="#46547e"/></linearGradient></defs>
    <ellipse cx="120" cy="208" rx="97" ry="11" fill="#130e30" opacity=".48"/>
    <g stroke="#2d183d" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${[fox,knight,dragon][chapter]}</g></svg>`;
}
