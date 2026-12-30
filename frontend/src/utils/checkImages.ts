export const IMAGE_TYPES = ['image/jpeg', 'image/png']

const MAX_MB = 5

/**
 * Finds files that the server would refuse, so they aren't sent in vain.
 * Returns a message for each of them.
 */
export function checkImages(files: File[]): string[] {
  return files.flatMap(({ name, size, type }) => {
    // The browser doesn't know every type. The server looks inside the file.
    if (type !== '' && !IMAGE_TYPES.includes(type)) {
      return [`${name}: not a JPG or PNG image`]
    }
    return size > MAX_MB * 1024 * 1024
      ? [`${name}: larger than ${MAX_MB} MB`]
      : []
  })
}
