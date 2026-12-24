The animated drawings in the "How it works" scenes. Each file is the inside of
an <svg> that is 600 wide and 380 tall.

Movement comes from five classes, defined in static/css/style.css, section 11.
Every one describes where a shape STARTS. It ends where the drawing puts it.

  a-fade    starts invisible
  a-grow    starts with no height and grows upward
  a-move    starts shifted by --dx and --dy, then slides into place
  a-tint    starts in the color --from and changes to its own fill
  a-gone    the reverse: starts solid and ends almost invisible

  style="--d: 1.5s" makes a shape wait 1.5 seconds before it moves.
