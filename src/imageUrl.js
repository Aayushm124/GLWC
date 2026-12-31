// Asks Cloudinary for a photo resized to `width` pixels, in the lightest format the
// browser supports. The originals are 2000px and 1-2 MB each. Other URLs are unchanged.
export default function imageUrl(url, width) {
  if (typeof url !== "string") return url;
  return url.replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/,
    `$1f_auto,q_auto,c_limit,w_${width}/`,
  );
}
