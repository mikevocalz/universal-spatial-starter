/** Sample editorial commission for the Atelier demo. The photographs belong to the starter catalog. */
export const journalAuthor = {
  slug: 'atelier-studio', displayName: 'Atelier Studio', kind: 'organization' as const,
  displayRole: 'Showroom editorial team', bio: 'Notes on how furniture, light and materials work together in a room.',
};

export const journalStories = [
  {
    slug: 'a-chair-by-the-window', title: 'A chair by the window',
    deck: 'A leather lounge chair, a small stone table and enough space to turn a page.',
    excerpt: 'How to find a reading corner by moving one chair through the afternoon light.',
    photo: 'products/form-lounge-chair-lifestyle',
    sections: [
      { heading: 'Start with the view', paragraph: 'Pull a chair away from the wall and turn it slightly toward the window. Sit down with a book open. If the page catches a bright reflection, rotate the chair a little at a time until you can read comfortably. A small turn changes what you see when you look up, too.' },
      { heading: 'Give the table one job', paragraph: 'In the showroom, a small stone table stands beside the curved leather arm. Try placing a cup on your own side table while you are seated. If you have to lean across the arm or twist at the waist, bring the table closer. Leave just enough space between the two pieces to see their separate outlines.' },
      { heading: 'Walk past it', paragraph: 'Leave the book on the seat and walk your usual route through the room. The arrangement works when you can pass it carrying groceries and still want to return to it with your coffee. Before buying another piece, live with that position for an afternoon.' },
    ],
  },
  {
    slug: 'set-the-table-before-choosing-it', title: 'Set the table before choosing it',
    deck: 'A dining-room rehearsal with tape, four chairs and the dishes you already own.',
    excerpt: 'Try the footprint of an oval dining table in your room before committing to a size.',
    photo: 'products/terra-dining-table-lifestyle',
    sections: [
      { heading: 'Mark the edge', paragraph: 'Use a loose length of string to trace an oval on the floor. Set your chairs around it, then pull out the one nearest the doorway. Walk from the kitchen to that seat with a plate in hand. The tightest moment tells you more about the size you need than an empty floor plan.' },
      { heading: 'Look below the top', paragraph: 'The Terra table pairs a pale oval top with a fluted pedestal. A pedestal lets chairs approach a curved edge from several angles. When you try a table in person, sit where two people would meet around the curve and check where your knees and feet land.' },
      { heading: 'Set a real supper', paragraph: 'On your current table, lay out two place settings, a serving bowl and a water jug inside the width you marked. Reach for the bowl from each chair. That little rehearsal helps you decide whether you want a deeper top for shared dishes or more room behind the seats.' },
    ],
  },
  {
    slug: 'where-the-lamp-goes-at-dusk', title: 'Where the lamp goes at dusk',
    deck: 'An evening test for placing a floor lamp beside the sofa.',
    excerpt: 'Move a shaded lamp between two positions and watch what happens to the page, the wall and the seat opposite.',
    photo: 'products/halo-floor-lamp-lifestyle',
    sections: [
      { heading: 'Wait for the room to change', paragraph: 'At dusk the window turns blue while the wall near a lamp takes on its own color. Switch off the ceiling light for a moment. Notice which surfaces you can still see clearly from the sofa and which corner disappears. That is a better starting point for placing a lamp than an empty corner in daylight.' },
      { heading: 'Test two positions', paragraph: 'Set the floor lamp beside the sofa, then try it slightly behind the arm. Read a few lines in each position. In the Halo photograph the metal shade sends a pool of light down toward the seat. From across the room, check whether you see the underside of the shade or the bulb itself.' },
      { heading: 'Leave a clear path', paragraph: 'Once the light feels right, stand up and reach for the switch as you normally would. Follow the cord all the way to the outlet and keep it out of the walking route. Check the arrangement again with the overhead light on. You now have two usable settings for the same seat.' },
    ],
  },
];
