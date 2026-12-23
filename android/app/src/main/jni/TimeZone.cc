#include <jsi/hermes-interfaces.h>
#include <react/jni/JRuntimeExecutor.h>

// Android updates Intl immediately, but Hermes caches Date offsets. Run the
// invalidation on the runtime thread before JS recomputes local prayer times.
extern "C" JNIEXPORT void JNICALL
Java_com_sazda_MainApplication_resetTimeZone(
    JNIEnv *, jobject, facebook::react::JRuntimeExecutor::javaobject executor) {
  facebook::jni::alias_ref<facebook::react::JRuntimeExecutor::javaobject> holder(executor);
  holder->cthis()->get()([](facebook::jsi::Runtime &runtime) {
    if (auto *hermes = facebook::jsi::castInterface<facebook::hermes::IHermes>(&runtime)) {
      hermes->resetTimezoneCache();
    }
  });
}
