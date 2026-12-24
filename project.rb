# Makes Probe.xcodeproj: the stand-in with made-up words and a UI test that drives Apple's own apps.
begin
  require 'xcodeproj'
rescue LoadError
  system('gem install xcodeproj --user-install --no-document -q'); Gem.clear_paths; require 'xcodeproj'
end
p = Xcodeproj::Project.new('Probe.xcodeproj')
app = p.new_target(:application, 'Bank', :ios, '17.0')
ui = p.new_target(:ui_test_bundle, 'Probe', :ios, '17.0')
app.add_file_references([p.main_group.new_file('Bank.swift')])
ui.add_file_references([p.main_group.new_file('Probe.swift')])
ui.add_dependency(app)
[[app, 'kz.yera.bank'], [ui, 'kz.yera.probe']].each do |t, id|
  t.build_configurations.each do |c|
    c.build_settings.merge!('PRODUCT_BUNDLE_IDENTIFIER' => id, 'GENERATE_INFOPLIST_FILE' => 'YES', 'SWIFT_VERSION' => '5.0', 'CODE_SIGN_IDENTITY' => '-', 'CODE_SIGN_STYLE' => 'Manual',
                            'TARGETED_DEVICE_FAMILY' => '1', 'PRODUCT_NAME' => '$(TARGET_NAME)', 'INFOPLIST_KEY_UILaunchScreen_Generation' => 'YES', 'INFOPLIST_KEY_CFBundleDisplayName' => 'Bank')
    c.build_settings['TEST_TARGET_NAME'] = 'Bank' if t == ui
  end
end
p.save
s = Xcodeproj::XCScheme.new
s.add_build_target(app)
s.add_test_target(ui)
s.set_launch_target(app)
s.save_as(p.path, 'Probe', true)
