**Most S3 upload code works with Supabase Storage after you change the
endpoint, turn on path-style addressing and use Supabase's S3 keys. Plain
uploads, multipart uploads, signed links and batch deletes are all
documented as supported. Code breaks when it sends ACLs, object tags,
AWS KMS encryption or a storage class. Check signed upload links too: the
current AWS SDK for JavaScript signs a checksum of an empty file into them
unless you turn that off.**

| Operation, AWS SDK for JavaScript 3.1195 | What the SDK sent              | Supabase's documentation |
| ---------------------------------------- | ------------------------------ | ------------------------ |
| Small `PutObject`                        | CRC32 checksum headers         | Supported                |
| 12 MiB multipart upload                  | 5 requests, CRC32 on each part | Supported                |
| Signed `PUT` link                        | CRC32 of an empty body in URL  | Signed URLs supported    |
| `DeleteObjects`                          | CRC32 checksum headers         | Supported                |
| `ACL: 'public-read'`                     | `x-amz-acl`                    | Not supported            |
| `Tagging`                                | `x-amz-tagging`                | Not supported            |
| `ServerSideEncryption: 'aws:kms'`        | `x-amz-server-side-encryption` | Not supported            |
| `StorageClass`                           | `x-amz-storage-class`          | Not supported            |

## What we tested

On 22 December 2026 we pointed `@aws-sdk/client-s3`, `lib-storage` and
`s3-request-presigner`, version 3.1195.0, at a local server that recorded
each request. We ran every operation once with default settings and once with
checksums set to `WHEN_REQUIRED`, then compared the headers with Supabase's
compatibility table. We didn't upload to a hosted project, so this shows what
your client sends, not how Supabase's servers answer.

## Why the client settings come first

```js
import { S3Client } from '@aws-sdk/client-s3';

export const s3 = new S3Client({
  endpoint: `https://${process.env.PROJECT_REF}.storage.supabase.co/storage/v1/s3`,
  region: process.env.SUPABASE_REGION,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});
```

### Path style

Without `forcePathStyle` the SDK puts the bucket name in front of the host,
and that host doesn't exist. The error looks like a DNS or certificate
problem, not a storage one.

### Checksums

Since early 2025 the SDK adds a CRC32 checksum to uploads by default.
Supabase's table doesn't say whether `PutObject` accepts it, and marks
checksum options on `CopyObject` as unsupported. `WHEN_REQUIRED` stopped the
headers on uploads and parts in our run. `DeleteObjects` still sent one,
because S3 requires a checksum there.

### Signed upload links

With default settings, our signed link contained
`x-amz-checksum-crc32=AAAAAA==`, the checksum of zero bytes, because the file
wasn't known when the link was made. A server that checks it must refuse the
real file. With `WHEN_REQUIRED` the parameter was gone.

## Which keys to use

An S3 access key from the dashboard has full access to every bucket and
ignores row-level security. Keep it on a server. For uploads that should
follow a user's permissions, Supabase accepts a session token: the project
reference as access key, the anon key as secret, and the user's JWT as
session token. The newer publishable key can't be used as that secret.

## What to do about unsupported options

| Your code uses                | Replace it with                                        |
| ----------------------------- | ------------------------------------------------------ |
| Public ACL per object         | A public bucket for public files                       |
| Tags for search or billing    | Columns in your own table, keyed by path               |
| Lifecycle expiration of files | A scheduled job; lifecycle covers old versions only    |
| Object Lock                   | A provider that supports it, for records you must keep |
| Bucket CORS rules             | Not configurable through S3; test your browser origin  |
| KMS or customer keys          | Encrypt before upload if policy requires your own key  |

Unfinished multipart uploads are removed after 24 hours, so a cleanup rule
for them isn't needed. Two other limits stop a migration late: file names
accept only a listed set of characters, and the largest file is 50 MB on
Free and 500 GB on paid plans.

## Verify it

Run four calls against a test bucket before moving anything: upload a 1 KB
file, upload a 20 MB file in parts, upload through a signed link with `curl`,
and delete both in one batch. Then list the bucket. Compare the downloaded
bytes with the originals, and try one file name with spaces and accents.

## On Gregale

Gregale (we run it) also has an [S3 endpoint](/docs/object-storage-s3-api),
and the same SDK settings apply: path style, and `WHEN_REQUIRED` before
signing an upload link, because it does refuse a mismatched checksum. It
accepts object tags, which Supabase doesn't. It has no public buckets by ACL
and no browser form uploads, and one request can carry at most 64 MiB. Pro
includes 50 GiB, then $0.03 per GiB a month. If your app already uses
Supabase's image transformations, stay there.

Related: [direct browser uploads with multipart](/articles/direct-browser-uploads-resumable-multipart-storage),
[Supabase Storage cost for an image-heavy app](/articles/supabase-storage-cost-image-heavy-app) and
[private object storage without IAM work](/articles/private-object-storage-without-s3-iam).

Sources: our recorded requests; Supabase [S3
compatibility](https://supabase.com/docs/guides/storage/s3/compatibility),
[S3 authentication](https://supabase.com/docs/guides/storage/s3/authentication)
and [file limits](https://supabase.com/docs/guides/storage/uploads/file-limits).
