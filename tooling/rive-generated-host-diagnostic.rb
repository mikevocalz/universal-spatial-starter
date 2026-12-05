#!/usr/bin/env ruby
# Diagnostic branch only. Trim the generated app project, not a source package.
require "pathname"
require "xcodeproj"
require "rexml/document"

project_dir = Pathname.new(ARGV.fetch(0)).expand_path
variant = ARGV.fetch(1)
ios_dir = project_dir.dirname
aggregate = ios_dir + "build/generated/autolinking"
names = case variant
        when "rive" then %w[RNRive]
        when "mixed" then %w[RNRive NitroTflite ExpoNotifications ReactNativePurchases]
        else abort "Unknown diagnostic variant: #{variant}"
        end

manifest = (aggregate + "Package.swift").read
deps = manifest.scan(/\.package\(name: "([^"]+)", path: "([^"]+)"\)/).to_h
products = manifest.scan(/\.product\(name: "([^"]+)", package: "([^"]+)"\)/).to_h.invert
names.each do |name|
  abort "Generated SwiftPM package missing: #{name}" unless deps[name] && products[name]
end
package_lines = names.map { |name| %Q[.package(name: "#{name}", path: "#{deps.fetch(name)}")] }
product_lines = names.map { |name| %Q[.product(name: "#{products.fetch(name)}", package: "#{name}")] }
(aggregate + "Package.swift").write(<<~SWIFT)
  // swift-tools-version: 6.0
  import PackageDescription
  let package = Package(
    name: "Autolinked",
    platforms: [.iOS("16.4")],
    products: [.library(name: "Autolinked", targets: ["AutolinkedAggregate"])],
    dependencies: [#{package_lines.join(", ")}],
    targets: [.target(
      name: "AutolinkedAggregate",
      dependencies: [#{product_lines.join(", ")}],
      path: "AutolinkedAggregate"
    )]
  )
SWIFT
aggregate_source = aggregate + "AutolinkedAggregate/AutolinkedAggregate.swift"
abort "Unexpected aggregate layout" unless aggregate_source.file?
aggregate_source.write("public enum RiveDiagnosticAggregate {}\n")

project = Xcodeproj::Project.open(project_dir.to_s)
target = project.targets.find { |t| t.product_type == "com.apple.product-type.application" }
abort "No generated iOS application target" unless target && target.name == "SpatialStarter"
abort "No Autolinked product reference" unless target.package_product_dependencies.any? { |p| p.product_name == "Autolinked" }
keep_products = %w[Autolinked ReactHeaders ReactNativeHeaders ReactNativeDependenciesHeaders]
target.package_product_dependencies.delete_if { |p| !keep_products.include?(p.product_name) }
target.frameworks_build_phase.files.dup.each do |f|
  f.remove_from_project unless f.product_ref && keep_products.include?(f.product_ref.product_name)
end
target.build_phases.dup.each do |phase|
  phase.remove_from_project unless [target.frameworks_build_phase, target.source_build_phase].include?(phase)
end
target.source_build_phase.files.dup.each(&:remove_from_project)
(ios_dir + "RiveDiagnostic.swift").write("import Foundation\n@main struct RiveDiagnostic { static func main() {} }\n")
src = project.main_group.new_file("RiveDiagnostic.swift")
target.add_file_references([src])
project.save

scheme_path = project_dir + "xcshareddata/xcschemes/SpatialStarter.xcscheme"
scheme = REXML::Document.new(scheme_path.read)
action = scheme.elements["Scheme/BuildAction"]
abort "No scheme BuildAction" unless action
action.elements.to_a("PreActions").each { |element| action.delete_element(element) }
action.elements.to_a("BuildActionEntries/BuildActionEntry").each do |entry|
  ref = entry.elements["BuildableReference"]
  entry.parent.delete_element(entry) unless ref && ref.attributes["BlueprintIdentifier"] == target.uuid
end
File.open(scheme_path, "w") { |file| scheme.write(file) }
puts "Prepared generated app target: #{variant}, #{names.join(", ")}"
