export const botHTML = (mood = "") => `
  <div class="bot ${mood}" aria-hidden="true">
    <div class="bot-body"><div class="bot-face"><i class="eye"></i><i class="eye"></i><i class="smile"></i></div></div>
    <svg class="cap" viewBox="0 0 120 64">
      <path class="cap-base" d="M32 30v18q28 14 56 0V30z"/>
      <path class="cap-top" d="M60 4 116 25 60 46 4 25z"/>
      <g class="tassel"><path d="M60 25 102 31v18"/><circle cx="102" cy="53" r="5"/></g>
    </svg>
  </div>`;
