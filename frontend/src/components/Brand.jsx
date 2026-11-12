import { useT } from '../i18n';
/** Transparent crops of the approved artwork; never recreate its typography in CSS. */
export function BrandMark({ className = "" }) {
  return (
    <img
      src="/brand/edufusion-mark-alpha.png"
      width="546"
      height="454"
      className={`brand-mark ${className}`}
      alt=""
    />
  );
}

export default function Brand({ compact = false, full = false }) {
  const localize = useT();
  return (
    <span
      className={`brand ${full ? "brand-full" : ""}`}
      role="img"
      aria-label={full ? localize("brand.edufusion_all_your_learning_in_one") : "EduFusion"}
    >
      {full ? (
        <img src="/brand/edufusion-full-alpha.png" width="973" height="716" alt="" />
      ) : (
        <>
          <BrandMark />
          {!compact && (
            <img className="brand-wordmark" src="/brand/edufusion-wordmark-alpha.png" width="973" height="173" alt="" />
          )}
        </>
      )}
    </span>
  );
}
