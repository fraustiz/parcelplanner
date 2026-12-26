# The gallery (`/gallery`)

Players publish a layout from **Share → Publish to the gallery**. It waits for
review, then appears in the gallery, where anyone can vote for it, open it in
their editor, or report it. There are no accounts anywhere in this.

## How it works without accounts

| Need | Answer |
|---|---|
| An author withdraws their layout | Publishing returns a random token, kept in the author's `localStorage` (`parcelplanner.gallery.mine`). The server keeps only its SHA-256. Clearing the browser loses the right to withdraw, never the layout. |
| One vote per person | A vote is stored as `HMAC(secret, "vote", entry id, address)`, cut to 64 bits. The same address cannot vote twice for one entry. No address is stored, and the hashes of one person on two entries cannot be linked. |
| A signal harder to fake than a click | A **copy** is counted when someone opens the layout in their editor from the gallery, once per address, with the same hashing. A copy weighs two votes (`COPY_WEIGHT`). |
| Ranking | *Trending*: points decayed by age, `(points + 1) / (hours + 2)^1.5`. *All time*: points. *Newest*: date. See `src/core/gallery.ts`. |

The HMAC secret is generated on first use at `<data>/gallery/secret`. Losing it
does not lose votes, only the memory of who voted, so a person could vote again.

An address is an imperfect identity: a whole office or a mobile carrier's CGNAT
can share one, and a person can change theirs. That is accepted. The admin page
can hide anything that was gamed.

## Moderation

New entries are **pending** until approved, because their title and description
are free text. Each new entry is announced on the Discord webhook, when
`PARCELPLANNER_DISCORD_WEBHOOK` is set. When `PARCELPLANNER_ADMIN_KEY` is set too, the
message carries a ready link to the admin page on that entry, **key included**:
keep the channel private, and change the key if the channel ever leaks.

The admin page is `/gallery/admin?key=<PARCELPLANNER_ADMIN_KEY>`, behind the
same key and rules as `/suggestions`: it answers 404 without the key.
Approve, Hide or Delete. Approving clears an entry's reports.

**Reports.** Anyone can report an entry once (reason: offensive, broken, spam,
other, plus an optional note). After `REPORTS_TO_HIDE` (3) distinct reports the
entry goes back to *pending*, out of the gallery, and Discord is told. Reported
entries are listed first on the admin page with their reasons.

**Withdrawals.** An author can take their entry down at any time, waiting or
approved. The entry is deleted at once and Discord is told its title and short
link, so the admin knows why it is gone.

Limits: 5 000 entries in all, 200 pending at once. Past either, publishing
answers 507 and the dialog says the gallery is not taking layouts.

## Blocking VPNs and datacenters (optional)

Votes, copies and reports can be closed to known VPN and datacenter ranges.
Browsing and publishing never are. Without the file, nothing is blocked.

The file is `<data>/gallery/blocklist.txt`, or `PARCELPLANNER_VOTE_BLOCKLIST`:
one CIDR per line, IPv4 or IPv6, `#` comments allowed. It is reread when it
changes, checked at most once a minute.

A public list, refreshed daily, is X4BNet's `lists_vpn` on GitHub. A cron job
on the host can keep it current, for example:

```sh
# Check the paths on https://github.com/X4BNet/lists_vpn before using them.
curl -fsS https://raw.githubusercontent.com/X4BNet/lists_vpn/main/output/vpn/ipv4.txt \
     https://raw.githubusercontent.com/X4BNet/lists_vpn/main/output/datacenter/ipv4.txt \
  > /path/to/volume/gallery/blocklist.txt.new \
  && mv /path/to/volume/gallery/blocklist.txt.new /path/to/volume/gallery/blocklist.txt
```

What it does not catch: residential proxies and phone hotspots. What it costs:
someone browsing behind a VPN cannot vote, and is told why.

## Storage

One JSON file per entry under `<data>/gallery/entries/`, on the same volume as
the short links (see [short-links.md](short-links.md)). The layout itself is a
normal short link, so withdrawing or deleting an entry never breaks a link
someone already shared.
