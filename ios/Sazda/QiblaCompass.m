#import <CoreLocation/CoreLocation.h>
#import <CoreMotion/CoreMotion.h>
#import <React/RCTEventEmitter.h>

@interface QiblaCompass : RCTEventEmitter
@end

@implementation QiblaCompass {
  CMMotionManager *_motion;
  NSInteger _session;
}

RCT_EXPORT_MODULE(QiblaCompass)

+ (BOOL)requiresMainQueueSetup { return NO; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }
- (NSArray<NSString *> *)supportedEvents { return @[@"SazdaQiblaHeading"]; }

// The shared JS hook subscribes through DeviceEventEmitter and owns one
// explicit sensor session, just as on Android.
- (instancetype)init { return [super initWithDisabledObservation]; }

RCT_EXPORT_METHOD(startTracking:(NSInteger)session
                  latitude:(double)latitude
                  longitude:(double)longitude
                  camera:(BOOL)camera
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  if (!_motion) _motion = [CMMotionManager new];
  [_motion stopDeviceMotionUpdates];
  _session = session;
  CMAttitudeReferenceFrame available = CMMotionManager.availableAttitudeReferenceFrames;
  CLAuthorizationStatus auth = [CLLocationManager new].authorizationStatus;
  BOOL location = auth == kCLAuthorizationStatusAuthorizedAlways ||
                  auth == kCLAuthorizationStatusAuthorizedWhenInUse;
  BOOL useTrueNorth = location && (available & CMAttitudeReferenceFrameXTrueNorthZVertical);
  CMAttitudeReferenceFrame frame = useTrueNorth ? CMAttitudeReferenceFrameXTrueNorthZVertical
                                               : CMAttitudeReferenceFrameXMagneticNorthZVertical;
  if (!_motion.deviceMotionAvailable || !(available & frame)) {
    resolve(@NO);
    return;
  }

  _motion.deviceMotionUpdateInterval = 0.02;
  __weak QiblaCompass *weakSelf = self;
  __block double last = -1, previous = 0;
  __block int quality = -1;
  [_motion startDeviceMotionUpdatesUsingReferenceFrame:frame
      toQueue:NSOperationQueue.mainQueue
      withHandler:^(CMDeviceMotion *data, NSError *error) {
    QiblaCompass *owner = weakSelf;
    if (!owner || owner->_session != session || error || !data ||
        NSProcessInfo.processInfo.systemUptime - data.timestamp > 0.35) return;

    // Reference axes are north, west and up. Project the screen's top
    // edge (+Y) or the rear camera (-Z) into the horizontal plane.
    CMRotationMatrix r = data.attitude.rotationMatrix;
    double north = camera ? -r.m31 : r.m21;
    double east = camera ? r.m32 : -r.m22;
    double pose = camera ? -data.gravity.y : -data.gravity.z;
    double heading = fmod(atan2(east, north) * 180 / M_PI + 360, 360);
    int next = pose < (quality == 2 ? 0.76 : 0.68) ? 2 :
        data.magneticField.accuracy < CMMagneticFieldCalibrationAccuracyMedium ? 1 : 0;
    if (quality == next && (next || fabs(remainder(heading - previous, 360)) < 0.18) &&
        data.timestamp - last < 0.16) return;
    previous = heading;
    quality = next;
    last = data.timestamp;
    [owner sendEventWithName:@"SazdaQiblaHeading" body:@{
      @"session": @(session), @"time": @(last * 1000), @"heading": @(heading),
      @"quality": @(quality), @"magnetic": @(!useTrueNorth)
    }];
  }];
  resolve(@YES);
}

RCT_EXPORT_METHOD(stop:(NSInteger)session)
{
  if (_session == session) {
    _session = -1;
    [_motion stopDeviceMotionUpdates];
  }
}

- (void)invalidate {
  [_motion stopDeviceMotionUpdates];
  [super invalidate];
}
@end
