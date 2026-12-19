import firestore, { type FirebaseFirestoreTypes } from "@react-native-firebase/firestore";
import type { GameEntry } from "@gaming-zone/core";

/**
 * Firestore reads and writes for a user's game ratings.
 *
 * A rating is stored twice — as `users/{uid}/ratings/{gameId}` and as a `rating`
 * field on the game's document inside the "rated" list — and the value is then
 * mirrored onto the game's document in every *other* list that holds it. That
 * mirroring loop used to be copy-pasted into three call sites (two of them in
 * `useGameMutations`), so it lives here now.
 */

async function applyRatingFieldMirrors(
  batch: FirebaseFirestoreTypes.WriteBatch,
  uid: string,
  gameIdStr: string,
  newRating: number,
): Promise<void> {
  const listsSnap = await firestore()
    .collection("users")
    .doc(uid)
    .collection("lists")
    .get();

  const gameRefs = listsSnap.docs
    .filter((listDoc) => listDoc.id !== "rated")
    .map((listDoc) => listDoc.ref.collection("games").doc(gameIdStr));
  const gameSnaps = await Promise.all(gameRefs.map((gameRef) => gameRef.get()));

  gameRefs.forEach((gameRef, index) => {
    if (!gameSnaps[index]?.exists()) return;
    batch.update(
      gameRef,
      newRating === 0 ? { rating: firestore.FieldValue.delete() } : { rating: newRating },
    );
  });
}

/**
 * Saves (`newRating` > 0) or clears (`newRating` === 0) the user's rating and
 * keeps the "rated" list and the other lists in sync.
 *
 * The "rated" list is created on demand: a user can rate a game from the
 * details screen without ever having used the lists feature.
 */
export async function saveGameRating(
  uid: string,
  gameId: string | number,
  newRating: number,
  game: GameEntry,
): Promise<void> {
  const gameIdStr = String(gameId);
  const ratingRef = firestore()
    .collection("users")
    .doc(uid)
    .collection("ratings")
    .doc(gameIdStr);

  const ratedListRef = firestore()
    .collection("users")
    .doc(uid)
    .collection("lists")
    .doc("rated");
  const ratedGameRef = ratedListRef.collection("games").doc(gameIdStr);

  const batch = firestore().batch();

  if (newRating === 0) {
    batch.delete(ratingRef);
    batch.delete(ratedGameRef);
  } else {
    batch.set(
      ratedListRef,
      {
        name: "Rated",
        type: "default",
        createdAt: firestore.FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    batch.set(ratingRef, {
      rating: newRating,
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
    batch.set(ratedGameRef, {
      id: game.id,
      name: game.name,
      cover_image_id: game.cover_image_id ?? null,
      release_date: game.release_date ?? "N/A",
      rating: newRating,
      ratedAt: firestore.FieldValue.serverTimestamp(),
    });
  }

  await applyRatingFieldMirrors(batch, uid, gameIdStr, newRating);
  await batch.commit();
}

/**
 * Mirrors the `rating` field — or its absence, when `newRating` is 0 — onto the
 * game's document in every list except "rated".
 *
 * Exported separately because deleting a game straight out of the "rated" list
 * needs the mirroring without touching either rating document.
 */
export async function syncRatingFieldAcrossLists(
  uid: string,
  gameId: string | number,
  newRating: number,
): Promise<void> {
  const batch = firestore().batch();
  await applyRatingFieldMirrors(batch, uid, String(gameId), newRating);
  await batch.commit();
}
