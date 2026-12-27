# The gallery (`/gallery`)

Players publish a layout from **Share → Publish to the gallery**. It waits for
review, then appears in the gallery, where anyone can vote for it, open it in
their editor, or report it. There are no accounts anywhere in this.

## How it works without accounts

| Need | Answer |
|---|---|
| An author withdraws their layout | Publishing returns a random token, kept in the author's `localStorage` (`parcelplanner.gallery.mine`). The server keeps only its SHA-256. Clearing the browser loses the right to withdraw, never the layout. |
| One vote per person | A vote is stored as `HMAC(secret, "vote", entry id, address)`, cut to 64 bits. The same address cannot vote twice for one entry. In IPv6 the address counts by its /64 network, since one home holds a whole /64. A vote or a copy never stores the address, and the hashes of one person on two entries cannot be linked. |
| A signal harder to fake than a click | A **copy** is counted when someone opens the layout in their editor from the gallery, once per address, with the same hashing. A copy weighs two votes (`COPY_WEIGHT`). |
| Ranking | *Trending*: points decayed by age, `(points + 1) / (hours + 2)^1.5`. *All time*: points. *Newest*: date. See `src/core/gallery.ts`. |

The HMAC secret is generated on first use at `<data>/gallery/secret`. Losing it
does not lose votes, only the memory of who voted, so a person could vote again.

An address is an imperfect identity: a whole office, a relay service or a mobile
carrier's CGNAT can share one, and a person can change theirs, or hold several
IPv6 networks when their provider hands out more than a /64. That is accepted. The admin page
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

## Activity log

The bottom of the admin page lists who published, withdrew, reported or
moderated a layout: action, title, entry id, time and **IP address**. It answers
questions such as "did the author really withdraw this, or did someone use the
admin key?". Votes and copies are not in it, nor are refused actions.

An IP address is personal data, so the log is kept narrow:

- Lines live in `<data>/gallery/log/YYYY-MM-DD.jsonl`, readable by the server's
  user only, one file per UTC day. The server erases files older than 21 days
  (`LOG_DAYS`), at startup and then every hour.
- The addresses never go to Discord. The admin key does, in the review links,
  and it now opens them: one more reason to keep that channel private.
- Sentry gets no request header, so no address (`sentry.shared.ts`).
- The publish, report and withdraw dialogs say the address is recorded and
  erased within 60 days (`gallery.addressNote`). That is 21 days here, plus the
  14 nightly backups kept of the volume, plus a margin for nights without one.
  Keeping either for longer means changing that text.
- A day stops at about 5 000 lines, with an error in the server's log, so a
  flood cannot fill the disk.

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
