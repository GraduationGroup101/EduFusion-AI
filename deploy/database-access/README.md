# Windows staging database access

Accounts prepared: **nizar, basem, abdullah_sh, moe**. Access remains disabled until the operator verifies each person's identity and public key. No shared logins, application passwords, root/sudo, Docker access, production access or Dokploy database access are provided.

## Each developer

1. Install [DbGate Community Desktop](https://www.dbgate.io/download-community/) for Windows. Open PowerShell and generate your own key:
   ```powershell
   ssh-keygen -t ed25519 -a 64 -f "$env:USERPROFILE\.ssh\edufusion_staging"
   ssh-keygen -lf "$env:USERPROFILE\.ssh\edufusion_staging.pub"
   ```
   Use a passphrase. Send **only the `.pub` file** to the operator and verify its SHA256 fingerprint through a separate trusted channel. Never send the private key.
2. After the operator confirms enrollment, retrieve your personal connection credentials in your own private terminal:
   ```powershell
   ssh -T -i "$env:USERPROFILE\.ssh\edufusion_staging" efdb_nizar@57.131.165.60 credentials
   ```
   Replace `nizar` with your username. Confirm the server's SSH host fingerprint with the operator on first connection. Do not paste the resulting passwords/token into chat, tickets, Git, screenshots or a shared file.
3. Run the supplied helper; keep its terminal open:
   ```powershell
   .\Connect-StagingDatabases.ps1 -Developer nizar -KeyPath "$env:USERPROFILE\.ssh\edufusion_staging"
   ```
4. In DbGate, create these two connections. External tunnels are already running: **leave DbGate SSH mode off**.

   | Field | PostgreSQL | MongoDB |
   | --- | --- | --- |
   | Server | `127.0.0.1` | `127.0.0.1` |
   | Port | `15432` | `27018` |
   | User/password | Your personal `postgres` values | Your personal `mongo` values |
   | Database | `edufusion_academic_protected` (or `edufusion_synthetic`) | Your `mongo.database` value |
   | Authentication database | — | Your `mongo.authSource` value |
   | Extra settings | SSL off inside the encrypted SSH tunnel | `directConnection=true`; TLS off inside SSH |

   PostgreSQL grants owner-level administration of the two staging application databases. MongoDB grants `dbOwner` only on the Chatbot application database. These personal roles have no cluster superuser or application-service credentials.
5. Open **http://127.0.0.1:16333/dashboard** for the [official Qdrant dashboard](https://qdrant.tech/documentation/web-ui/). Enter your **personal Qdrant JWT**, never the application API key. It permits administration of this staging Qdrant and expires after seven days; ask the operator to renew it. Existing documents, vectors and shared knowledge remain on the existing volumes.

Closing the tunnel terminal disconnects all three services. No database port is published on the VPS. The encrypted SSH channel connects directly to existing private Docker addresses, without changing Docker networks. Do not put these connections in DbGate Cloud or share credential exports. Use the existing backup workflow before bulk edits.

## Operator enrollment (existing authorized VPS operator only)

The installed script is `/usr/local/lib/edufusion-db-access/access.py`. The four Linux accounts have no key until enrollment. Confirm identity and the fingerprint out of band, upload the public key to a root-private file, then run:

```sh
sudo python3 /usr/local/lib/edufusion-db-access/access.py activate \
  --developer nizar --public-key /root/nizar.pub \
  --verified-fingerprint SHA256:<independently-verified-fingerprint>
```

The command fails closed if the fingerprint differs, credentials already exist, or Qdrant's separate JWT authentication is unavailable. Credentials are generated privately; the verified key is installed last. The developer retrieves them over their own SSH session. Repeat separately for the other three names. No developer receives shell, sudo, Docker or access to arbitrary forwarded destinations.

Renew only a personal Qdrant token:

```sh
sudo python3 /usr/local/lib/edufusion-db-access/access.py renew --developer nizar
```

To revoke immediately, remove that account's `authorized_keys`, terminate only its SSH tunnel sessions, set its PostgreSQL role `NOLOGIN`, and drop only its personal MongoDB user. The Qdrant JWT expires automatically; without SSH access its private endpoint is unreachable. Preserve application users/data and keep the revocation record.

If a **storage** container is recreated with a different private address, run `prepare` again to refresh the three permitted destinations and `targets.json`, then refresh the enrolled users' `targets` fields in their private connection bundles. Ordinary application deployments preserve storage containers and need no refresh. Never add Dokploy's PostgreSQL address or port to the allowlist.
