import { avatarColorForName, resolveProfileImage } from "../utils/media";

function displayName(user) {
  if (!user) return "Player";

  return user.username || user.name || "Player";
}

export default function ChatAvatar({ user, size = 32 }) {
  const name = displayName(user);
  const initial = name.charAt(0).toUpperCase() || "?";
  const imageUrl = resolveProfileImage(user);
  const dimension = `${size}px`;

  return (
    <div
      className="shrink-0 rounded-full overflow-hidden flex items-center justify-center text-white font-semibold"
      style={{
        width: dimension,
        height: dimension,
        fontSize: `${Math.max(11, Math.round(size * 0.38))}px`,
        backgroundColor: imageUrl ? "#e5e7eb" : avatarColorForName(name),
      }}
      title={name}
      aria-hidden
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : (
        initial
      )}
    </div>
  );
}
