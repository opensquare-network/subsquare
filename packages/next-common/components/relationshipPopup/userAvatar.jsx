import { DisplayUserAvatar } from "next-common/components/profile/bio";

export function UserAvatar({ address, badge, size = 40, className = "" }) {
  if (!address) {
    return null;
  }

  const avatar = (
    <DisplayUserAvatar
      address={address}
      user={{}}
      size={size}
      className={className}
    />
  );

  if (!badge) {
    return avatar;
  }

  return (
    <div className="relative flex">
      {avatar}
      <span className="text-textPrimaryContrast text12Medium inline-block rounded-xl bg-theme500 absolute bottom-0 left-1/2 -translate-x-1/2 px-[0.375rem] box-border whitespace-nowrap">
        {badge}
      </span>
    </div>
  );
}
